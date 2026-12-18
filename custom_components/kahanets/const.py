"""Constants for the Kahanets Home Assistant integration."""

DOMAIN = "kahanets"
DEFAULT_API_BASE = "https://api.kahanets.org/v1"
DEFAULT_POLL_SECONDS = 180
MIN_POLL_SECONDS = 60
MAX_QUEUES = 6

CLIENT_HEADER = "X-Kahanets-Client"
CLIENT_VALUE = "Kahanets (HomeAssistant)"
USER_AGENT = "Kahanets (HomeAssistant)"

CONF_API_BASE = "api_base"
CONF_WATCH_CONFIG = "watch_config"
CONF_POLL_SECONDS = "poll_seconds"

PLATFORMS = ["binary_sensor", "sensor"]
