import unittest

from pydantic import ValidationError

from app.ai.context import MAX_HISTORY_CHARACTERS, MAX_HISTORY_MESSAGES, prepare_history
from app.ai.provider import ConversationMessage
from app.schemas.chat import ChatRequest


class ChatHistorySchemaTests(unittest.TestCase):
    def test_history_defaults_to_empty_and_accepts_valid_roles(self) -> None:
        self.assertEqual(ChatRequest(message="hello").history, [])
        request = ChatRequest(message="next", history=[
            {"role": "user", "content": "hello"},
            {"role": "assistant", "content": "hi"},
        ])
        self.assertEqual([entry.role for entry in request.history], ["user", "assistant"])

    def test_invalid_role_empty_content_and_oversize_are_rejected(self) -> None:
        invalid_histories = [
            [{"role": "system", "content": "rules"}],
            [{"role": "user", "content": ""}],
            [{"role": "assistant", "content": "   "}],
            [{"role": "user", "content": "x" * 4001}],
            [{"role": "user"}],
        ]
        for history in invalid_histories:
            with self.subTest(history=history[0].get("role")):
                with self.assertRaises(ValidationError):
                    ChatRequest(message="current", history=history)

    def test_history_count_has_a_hard_payload_limit(self) -> None:
        history = [{"role": "user", "content": "x"} for _ in range(101)]
        with self.assertRaises(ValidationError):
            ChatRequest(message="current", history=history)

    def test_current_message_validation_remains_unchanged(self) -> None:
        with self.assertRaises(ValidationError):
            ChatRequest(message=" ")
        with self.assertRaises(ValidationError):
            ChatRequest(message="x" * 4001)


class ContextPreparationTests(unittest.TestCase):
    def test_history_keeps_newest_eight_in_chronological_order(self) -> None:
        history = [ConversationMessage("user", str(index)) for index in range(12)]
        prepared = prepare_history(history, "current")
        self.assertEqual([item.content for item in prepared], [str(index) for index in range(4, 12)])
        self.assertLessEqual(len(prepared), MAX_HISTORY_MESSAGES)

    def test_aggregate_limit_drops_oldest_complete_messages(self) -> None:
        history = [
            ConversationMessage("user", "a" * 3000),
            ConversationMessage("assistant", "b" * 2500),
            ConversationMessage("user", "c" * 2500),
        ]
        prepared = prepare_history(history, "current")
        self.assertEqual([item.content[0] for item in prepared], ["b", "c"])
        self.assertLessEqual(sum(len(item.content) for item in prepared), MAX_HISTORY_CHARACTERS)

    def test_current_message_duplicate_is_removed_from_history(self) -> None:
        history = [ConversationMessage("user", "earlier"), ConversationMessage("user", "current")]
        prepared = prepare_history(history, "current")
        self.assertEqual([item.content for item in prepared], ["earlier"])

    def test_role_and_content_are_preserved(self) -> None:
        history = [ConversationMessage("user", "question"), ConversationMessage("assistant", "answer")]
        prepared = prepare_history(history, "next")
        self.assertEqual([(item.role, item.content) for item in prepared], [
            ("user", "question"), ("assistant", "answer")
        ])


if __name__ == "__main__":
    unittest.main()
