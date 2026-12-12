# MNFT Profiles plugin (Android)

This ExteraGram SDK plugin adds **Open MNFT profile** to the Telegram profile action menu. It opens the selected Telegram user's public MNFT profile in the `m_nft_bot` Mini App. The plugin also adds a settings row that launches the Mini App.

## Compatibility

- Android ExteraGram-compatible build with the plugin engine enabled
- ExteraGram plugin SDK `1.4.4.3+`
- Client version `12.5.1+`

AyuGram Android is based on exteraGram, but this specific plugin has not been checked against an AyuGram build. AyuGram Desktop, ExteraGram Desktop, and official Telegram are not targets for this Android plugin.

This is a client-side entry point. It does not write into Telegram's cloud profile or change what users on official Telegram see. The target user must have opened the Mini App at least once for the app's public-profile endpoint to have a profile record.

## Install for development

1. Install the `.plugin` file from the ExteraGram plugin catalog, or copy its Python source to the client's plugin directory as `mnft_profile.py`.
2. In AyuGram/ExteraGram Full, enable the plugin engine and enable **MNFT Profiles**.
3. Open a Telegram user's profile, open its actions menu, and choose **Открыть MNFT-профиль**.

The repository index for the in-app catalog is `extera-plugins.json` in this directory. When these files are available on the default GitHub branch, add the subdirectory repository in the plugin catalog using:

`https://github.com/BAbuinNe/Mnft-bot/tree/main/client-plugins/mnft-profile`

## Mini App deep link contract

The plugin opens `https://t.me/m_nft_bot?startapp=mnftprofile_<telegram-user-id>`. This requires the bot's Main Mini App to be configured in BotFather. The Mini App client recognizes this reserved `start_param` and opens that public profile. Numeric `start_param` values continue to be treated as referral IDs.

This is a prototype. It has not yet been installed or exercised in AyuGram/ExteraGram on a device. The customer-provided animated bubbles asset was not part of the files located so far, so this version does not implement that visual.