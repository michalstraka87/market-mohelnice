type AuthErrorLike = {
  code?: string
  status?: number
  message?: string
  name?: string
}

const CODE_MESSAGES: Record<string, string> = {
  same_password: 'Nové heslo musí být jiné než to současné.',
  weak_password: 'Heslo je příliš slabé. Zvol delší a silnější heslo.',
  over_email_send_rate_limit: 'Na tuto adresu už bylo odesláno příliš mnoho e-mailů. Počkej chvíli a zkus to znovu.',
  over_request_rate_limit: 'Příliš mnoho pokusů. Počkej pár minut a zkus to znovu.',
  over_sms_send_rate_limit: 'Příliš mnoho SMS. Počkej chvíli a zkus to znovu.',
  session_expired: 'Přihlášení vypršelo. Přihlas se znovu.',
  session_not_found: 'Přihlášení vypršelo. Přihlas se znovu.',
  refresh_token_not_found: 'Přihlášení vypršelo. Přihlas se znovu.',
  refresh_token_already_used: 'Přihlášení vypršelo. Přihlas se znovu.',
  reauthentication_needed: 'Pro tuto změnu se musíš znovu přihlásit.',
  reauthentication_not_valid: 'Ověření se nezdařilo. Přihlas se znovu a zkus to ještě jednou.',
  invalid_credentials: 'Nesprávný e-mail nebo heslo.',
  email_not_confirmed: 'E-mail ještě není potvrzený. Zkontroluj schránku a klikni na odkaz v e-mailu.',
  user_already_exists: 'Tento e-mail je již zaregistrovaný. Přihlaš se.',
  email_exists: 'Tento e-mail je již zaregistrovaný. Přihlaš se.',
  signup_disabled: 'Registrace je momentálně vypnutá.',
  email_provider_disabled: 'Přihlášení e-mailem je momentálně vypnuté.',
  user_banned: 'Tento účet je zablokovaný.',
  user_not_found: 'Účet s tímto e-mailem jsme nenašli.',
  email_address_invalid: 'Tato e-mailová adresa není platná.',
  email_address_not_authorized: 'Na tuto adresu teď nelze odeslat e-mail. Zkus jinou adresu.',
  validation_failed: 'Zkontroluj zadané údaje a zkus to znovu.',
  otp_expired: 'Odkaz vypršel. Požádej o nový.',
  flow_state_expired: 'Odkaz vypršel nebo už byl použit. Zkus to znovu.',
  flow_state_not_found: 'Odkaz vypršel nebo už byl použit. Zkus to znovu.',
  bad_code_verifier: 'Odkaz se nepodařilo ověřit. Otevři ho ve stejném prohlížeči, kde jsi o něj požádal.',
  request_timeout: 'Požadavek trval příliš dlouho. Zkus to znovu.',
  unexpected_failure: 'Služba je dočasně nedostupná. Zkus to znovu.',
  captcha_failed: 'Ověření se nezdařilo. Zkus to znovu.',
}

function asAuthError(error: unknown): AuthErrorLike | null {
  if (!error || typeof error !== 'object') return null
  return error as AuthErrorLike
}

function messageFromText(message: string): string | null {
  const text = message.toLowerCase()

  if (text.includes('same password') || text.includes('should be different')) {
    return CODE_MESSAGES.same_password
  }
  if (text.includes('weak password') || text.includes('password is known to be weak') || text.includes('password should')) {
    return CODE_MESSAGES.weak_password
  }
  if (text.includes('email rate limit') || text.includes('over_email_send_rate_limit')) {
    return CODE_MESSAGES.over_email_send_rate_limit
  }
  if (text.includes('rate limit') || text.includes('too many requests')) {
    return CODE_MESSAGES.over_request_rate_limit
  }
  if (text.includes('invalid login credentials') || text.includes('invalid credentials')) {
    return CODE_MESSAGES.invalid_credentials
  }
  if (text.includes('email not confirmed')) {
    return CODE_MESSAGES.email_not_confirmed
  }
  if (text.includes('already registered') || text.includes('already been registered') || text.includes('user already exists')) {
    return CODE_MESSAGES.user_already_exists
  }
  if (text.includes('session missing') || text.includes('auth session missing') || text.includes('session expired')) {
    return CODE_MESSAGES.session_expired
  }
  if (text.includes('reauthentication')) {
    return CODE_MESSAGES.reauthentication_needed
  }

  return null
}

export function mapAuthError(error: unknown, fallback: string): string {
  const authError = asAuthError(error)
  if (!authError) return fallback

  if (authError.name === 'AuthSessionMissingError') {
    return CODE_MESSAGES.session_expired
  }
  if (authError.name === 'AuthWeakPasswordError') {
    return CODE_MESSAGES.weak_password
  }

  if (authError.code && CODE_MESSAGES[authError.code]) {
    return CODE_MESSAGES[authError.code]
  }

  if (authError.message) {
    const fromMessage = messageFromText(authError.message)
    if (fromMessage) return fromMessage
  }

  if (authError.status === 429) {
    return CODE_MESSAGES.over_request_rate_limit
  }

  return fallback
}

export function loginQueryNotice(error: string | null, reset: string | null): { error: string; success: string } {
  if (reset === 'ok') {
    return { error: '', success: 'Heslo bylo změněno. Teď se můžeš přihlásit.' }
  }
  if (error === 'no_code') {
    return {
      error: 'V odkazu chybí potvrzovací kód. Otevři odkaz z e-mailu znovu, nebo se přihlas.',
      success: '',
    }
  }
  if (error === 'auth') {
    return {
      error: 'Odkaz se nepodařilo ověřit. Zkus se přihlásit, nebo požádej o nový e-mail.',
      success: '',
    }
  }
  if (error) {
    return { error: 'Přihlášení selhalo. Zkus to znovu.', success: '' }
  }
  return { error: '', success: '' }
}
