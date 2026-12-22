import unittest

from app.ai.context import MAX_HISTORY_CHARACTERS, MAX_HISTORY_MESSAGES, prepare_history
from app.ai.provider import ConversationMessage
from app.ai.system_prompt import NOVA_SYSTEM_INSTRUCTION, build_ollama_messages


class NOVASystemInstructionTests(unittest.TestCase):
    def test_identity_language_and_capability_rules_are_backend_owned(self) -> None:
        self.assertIn("Your permanent name is NOVA", NOVA_SYSTEM_INSTRUCTION)
        self.assertIn("Always spell it exactly NOVA with Latin letters", NOVA_SYSTEM_INSTRUCTION)
        self.assertIn("If asked your name, answer directly that your name is NOVA", NOVA_SYSTEM_INSTRUCTION)
        self.assertIn("newest user message", NOVA_SYSTEM_INSTRUCTION)
        self.assertIn("A Russian message requires a Russian answer in Cyrillic", NOVA_SYSTEM_INSTRUCTION)
        self.assertIn("An explicit language request overrides this", NOVA_SYSTEM_INSTRUCTION)
        self.assertIn("do not mix ordinary English words", NOVA_SYSTEM_INSTRUCTION)
        self.assertIn("You have no tools to operate the computer", NOVA_SYSTEM_INSTRUCTION)
        self.assertIn("It has no user-to-user chat, attachments, image input", NOVA_SYSTEM_INSTRUCTION)
        self.assertIn("You only know the messages included in this conversation request", NOVA_SYSTEM_INSTRUCTION)
        self.assertIn("clearly say you cannot access that chat", NOVA_SYSTEM_INSTRUCTION)

    def test_instruction_precedes_history_without_reordering_or_mutating_it(self) -> None:
        conversation = [
            ConversationMessage("user", "Привет"),
            ConversationMessage("assistant", "Здравствуйте"),
            ConversationMessage("user", "What is your name?"),
        ]
        sent = build_ollama_messages(conversation)
        self.assertEqual(sent[0], {"role": "system", "content": NOVA_SYSTEM_INSTRUCTION})
        self.assertEqual([(item["role"], item["content"]) for item in sent[1:3]], [
            ("user", "Привет"),
            ("assistant", "Здравствуйте"),
        ])
        self.assertIn("respond in English", sent[3]["content"])
        self.assertEqual(sent[4], {"role": "user", "content": "What is your name?"})
        self.assertEqual(len(conversation), 3)

    def test_system_instruction_is_added_outside_bounded_conversation_history(self) -> None:
        history = [ConversationMessage("user" if index % 2 == 0 else "assistant", "x" * 1000) for index in range(10)]
        retained = prepare_history(history, "current")
        self.assertEqual(len(retained), 6)
        self.assertLessEqual(len(retained), MAX_HISTORY_MESSAGES)
        self.assertLessEqual(sum(len(item.content) for item in retained), MAX_HISTORY_CHARACTERS)
        outgoing = build_ollama_messages([*retained, ConversationMessage("user", "current")])
        self.assertEqual(outgoing[0]["role"], "system")
        self.assertEqual(len(outgoing), len(retained) + 3)
        self.assertEqual(outgoing[-2]["role"], "system")
        self.assertIn("infer the response language", outgoing[-2]["content"])
        self.assertEqual(sum(len(item["content"]) for item in outgoing[1:1 + len(retained)]), sum(len(item.content) for item in retained))
        self.assertEqual(outgoing[-1], {"role": "user", "content": "current"})

    def test_each_new_conversation_gets_its_own_instruction(self) -> None:
        first = build_ollama_messages([ConversationMessage("user", "first chat")])
        second = build_ollama_messages([ConversationMessage("user", "new chat")])
        self.assertEqual(first[0], second[0])
        self.assertEqual(len(first), 3)
        self.assertEqual(len(second), 3)

    def test_current_language_instruction_follows_latest_user_message_not_history(self) -> None:
        messages = [
            ConversationMessage("user", "Привет, давай по-русски."),
            ConversationMessage("assistant", "Хорошо."),
            ConversationMessage("user", "Please answer in English."),
        ]
        sent = build_ollama_messages(messages)
        self.assertEqual(sent[1], {"role": "user", "content": messages[0].content})
        self.assertEqual(sent[2], {"role": "assistant", "content": messages[1].content})
        self.assertIn("respond in English", sent[3]["content"])
        self.assertEqual(sent[-1], {"role": "user", "content": messages[-1].content})

    def test_uzbek_markers_are_detected_without_matching_english_apostrophes(self) -> None:
        uzbek = build_ollama_messages([ConversationMessage("user", "Salom, bugun qanday yordam bera olasiz?")])
        english = build_ollama_messages([ConversationMessage("user", "O'Neil's project uses a local app.")])
        self.assertIn("respond in Uzbek", uzbek[1]["content"])
        self.assertIn("respond in English", english[1]["content"])

    def test_explicit_current_language_request_overrides_message_language(self) -> None:
        russian_request = build_ollama_messages([ConversationMessage("user", "Пожалуйста, ответь на английском: как тебя зовут?")])
        english_request = build_ollama_messages([ConversationMessage("user", "Please answer in Russian: what is your name?")])
        self.assertIn("respond in English", russian_request[1]["content"])
        self.assertIn("respond in Russian", english_request[1]["content"])

    def test_old_language_request_is_removed_but_old_turn_content_is_kept(self) -> None:
        history = [
            ConversationMessage("user", "Now answer in English. What is your name?"),
            ConversationMessage("assistant", "My name is NOVA."),
        ]
        current = ConversationMessage("user", "Привет! Как тебя зовут?")
        sent = build_ollama_messages([*history, current])
        self.assertEqual(sent[1], {"role": "user", "content": "What is your name?"})
        self.assertEqual(sent[2], {"role": "assistant", "content": "My name is NOVA."})
        self.assertIn("respond in Russian", sent[3]["content"])
        self.assertEqual(sent[4], {"role": "user", "content": current.content})
        self.assertEqual(sum(item["role"] == "user" and item["content"] == current.content for item in sent), 1)
        self.assertEqual(history[0].content, "Now answer in English. What is your name?")

    def test_ambiguous_short_message_uses_non_persistent_fallback(self) -> None:
        sent = build_ollama_messages([ConversationMessage("user", "NOVA")])
        self.assertIn("infer the response language", sent[1]["content"])


if __name__ == "__main__":
    unittest.main()
