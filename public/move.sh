#!/usr/bin/env bash
# Moves a Lever that Homebrew installed as the `aide` cask to the `lever` cask, once, keeping the
# notes, settings and app data (no zap) (spec/updates.md › Channels). aide-site serves it as
# https://lever.marshallku.dev/move.sh (its scripts/sync-from-aide.mjs copies it to public/move.sh):
#
#   curl -fsSL https://lever.marshallku.dev/move.sh | bash
#
# It quits Lever (the terminal's shells keep running while Keep shells running after Lever quits is
# on), swaps the cask and opens Lever again when it was running. Run on an install that already moved, it says so and changes nothing.
set -euo pipefail

TAP=marshallku/tap
APP_ID=com.marshallku.aide
# Quitting may wait on Lever asking about running programs (Keep shells running off).
QUIT_WAIT=60

say() { printf '==> %s\n' "$*"; }
fail() {
    printf 'move.sh: %s\n' "$*" >&2
    exit 1
}

# `brew migrate` leaves Caskroom/aide as a link to lever: only a real folder is an aide install.
installed() { [[ -d "$CASKROOM/$1" && ! -L "$CASKROOM/$1" ]]; }

running() { [[ "$(osascript -e "application id \"$APP_ID\" is running" 2>/dev/null)" == true ]]; }

quit_lever() {
    say "Quitting Lever"
    osascript -e "tell application id \"$APP_ID\" to quit" >/dev/null 2>&1 \
        || fail "macOS didn't let this terminal quit Lever; nothing was changed. Quit Lever yourself and run this again."
    local waited
    for ((waited = 0; waited < QUIT_WAIT; waited++)); do
        running || return 0
        sleep 1
    done
    fail "Lever didn't quit within ${QUIT_WAIT}s (is it asking something?); nothing was changed. Quit it and run this again."
}

# Everything runs from here, after bash has read the whole script: a command reading stdin under
# `curl … | bash` would otherwise eat the rest of it.
main() {
    [[ "$(uname -s)" == Darwin ]] || fail "Lever on Linux updates itself: there's nothing to move."
    command -v brew >/dev/null 2>&1 || fail "Homebrew isn't installed, so there's no aide cask to move."
    local tap_dir was_running=0
    CASKROOM="$(brew --caskroom)"
    if ! installed aide; then
        if installed lever; then
            say "Lever is already installed with the lever cask: nothing to move. brew upgrade --cask lever updates it."
            exit 0
        fi
        fail "Lever isn't installed with the Homebrew aide cask: there's nothing to move."
    fi
    ! installed lever || fail "both the aide and the lever casks are installed; nothing was changed."

    tap_dir="$(brew --repository "$TAP")"
    if [[ ! -f "$tap_dir/Casks/lever.rb" ]]; then
        say "Updating Homebrew: its copy of $TAP has no lever cask yet"
        brew update
        [[ -f "$tap_dir/Casks/lever.rb" ]] || fail "$TAP still has no lever cask after brew update; nothing was changed."
    fi
    # Homebrew 7 loads a tap's cask only once it is trusted, one name at a time.
    if brew trust --help >/dev/null 2>&1; then
        say "Trusting $TAP/lever"
        brew trust --cask "$TAP/lever"
    fi
    # The swap installs the version fetched first, not one an auto-update finds in between.
    export HOMEBREW_NO_AUTO_UPDATE=1

    if [[ -f "$tap_dir/Casks/aide.rb" ]]; then
        say "Downloading Lever (the lever cask) before anything is removed"
        brew fetch --cask "$TAP/lever"
        running && was_running=1
        [[ "$was_running" == 0 ]] || quit_lever
        say "Removing the aide cask (no zap: notes, settings and app data stay)"
        brew uninstall --cask aide
        say "Installing the lever cask"
        brew install --cask "$TAP/lever" \
            || fail "installing lever failed; your notes and settings are kept. Run: brew install --cask $TAP/lever"
    else
        # The tap renamed aide to lever: `aide` now resolves to lever, so the install moves by migrate.
        running && was_running=1
        [[ "$was_running" == 0 ]] || quit_lever
        say "Moving the aide install to lever"
        brew migrate --cask "$TAP/lever"
        brew upgrade --cask lever
    fi

    if ! installed lever || installed aide; then
        fail "Homebrew didn't end with only the lever cask installed."
    fi
    say "Moved: $(brew list --cask --versions lever) is installed with the lever cask"
    say "Kept: your notes, settings and app data (~/Library/Application Support/AIDE and the app's preferences)"
    say "From now on brew upgrade --cask lever updates it"
    if [[ "$was_running" == 1 ]]; then
        say "Opening Lever (macOS may first ask whether to open it, as for any download)"
        open -b "$APP_ID" || say "Open Lever from your Applications folder"
    fi
}

main "$@"
