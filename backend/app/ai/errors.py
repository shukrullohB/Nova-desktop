class ProviderError(Exception):
    """An expected failure while generating a provider response."""


class ProviderConfigurationError(ValueError):
    """Raised when the configured provider cannot be constructed."""
