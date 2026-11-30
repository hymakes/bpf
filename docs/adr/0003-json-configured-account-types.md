# Account types are JSON configuration

Account types are defined in a JSON config file with `category`, `taxAdvantaged`, and a default `taxOnWithdrawal`, rather than hardcoded TypeScript constants. This lets new account types be added later as configuration without a code change, which the user explicitly asked for. The trade-off is losing compile-time exhaustiveness checks, so the config needs runtime validation on load.
