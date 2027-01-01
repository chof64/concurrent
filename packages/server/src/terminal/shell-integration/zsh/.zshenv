# Modified in 2026 for Concurrent (@chof64/concurrent)
typeset -g CONCURRENT_SHELL_INTEGRATION_DIR="${${(%):-%N}:A:h}"

if [[ -n "${CONCURRENT_ZSH_ZDOTDIR-}" ]]; then
  export ZDOTDIR="${CONCURRENT_ZSH_ZDOTDIR}"
else
  unset ZDOTDIR
fi

if [[ -n "${ZDOTDIR-}" ]]; then
  if [[ -f "${ZDOTDIR}/.zshenv" ]]; then
    source "${ZDOTDIR}/.zshenv"
  fi
elif [[ -f "${HOME}/.zshenv" ]]; then
  source "${HOME}/.zshenv"
fi

source "${CONCURRENT_SHELL_INTEGRATION_DIR}/paseo-integration.zsh"
