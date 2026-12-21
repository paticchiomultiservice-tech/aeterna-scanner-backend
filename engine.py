"""Bounded multilingual heuristic. No URLs are opened, no content is retained.

The score is a rule index, NOT a calibrated probability of fraud or safety.
No finding returns a raw excerpt. Rule IDs are translated by the frontend.
"""
import asyncio
import re
import time
import unicodedata


ENGINE = "AETERNA Civil Shield / heuristic-2026-12-21"


class ScanCancelled(Exception):
    pass


class ScanTimedOut(Exception):
    pass


def pattern(value):
    return re.compile(value, re.IGNORECASE)


# Rejoin a small vocabulary of OCR-split tokens. Never concatenate arbitrary
# words or guess numbers. Keep punctuation and field boundaries for context.
SPLIT_TOKEN = pattern(r"\b(?:" + "|".join(
    r"[\s.-]{0,3}".join(token)
    for token in ("otp", "cvv", "password", "iban", "anydesk", "teamviewer", "rustdesk")
) + r")\b")
INVISIBLE = frozenset("\u00ad\u200b\u200c\u200d\u2060\ufeff")


def normalize(value):
    plain = "".join(c for c in unicodedata.normalize("NFKD", value.casefold())
                    if not unicodedata.combining(c) and c not in INVISIBLE)
    return SPLIT_TOKEN.sub(lambda m: re.sub(r"[\s.-]", "", m[0]), plain)


PATTERNS = {
    "urgency": pattern(r"\b(?:urgente?|urgent|immediat\w*|subito|entro oggi|ultima possibilita|last chance|act now|within 24 hours|aujourd.hui|derniere chance|ahora|hoy mismo|ultima oportunidad|agora|hoje|ultima chance)\b"),
    "credential": pattern(
        r"\b(?:password|passcode|mot de passe|contrasena|senha|otp|pin|cvv|"
        r"codic[ei] (?:di (?:sicurezza|verifica|accesso|conferma)|monouso|(?:ricevuto (?:via |per )?)?sms|a [468] cifre)|"
        r"(?:security|verification|one[ -]time|login|sms|[468][ -]digit) code|"
        r"code (?:de (?:securite|verification|confirmation)|a usage unique|sms)|"
        r"codigo (?:de (?:seguridad|seguranca|verificacion|verificacao|acceso|acesso|un solo uso|uso unico)|sms))\b"
    ),
    "money": pattern(r"\b(?:bonifico|pagamento|paga|pagare|transfer|payment|pay|virement|paiement|payer|transferencia|pago|pagar|pagamento|pix|ricarica|recharge|recarga)\b"),
    "threat": pattern(r"\b(?:sospes\w*|bloccat\w*|chiusura|suspended|blocked|closure|suspendu\w*|bloqu\w*|fermeture|suspendid\w*|suspens\w*|encerramento)\b"),
    # French prix also means price; premio can be an insurance premium.
    # Require an explicit winning/claiming context for these ambiguous words.
    "prize": pattern(r"\b(?:hai vinto|vincita|(?:ritira\w*|riscatta\w*) (?:il tuo |un )?premio|you (?:have )?won|winner|prize|gagnant|(?:vous avez |tu as )gagne|(?:reclamez|retirez) (?:votre |un )?prix|has ganado|ganador|(?:reclama|recoge) (?:tu |un )?premio|(?:voce )?ganhou|(?:resgate|reclame) (?:seu |um )?premio)\b"),
    "crypto": pattern(r"\b(?:bitcoin|btc|crypto|criptovalut\w*|cryptomonnaie\w*|criptomoned\w*|criptomoed\w*|gift card|carte regalo|cartes cadeaux|tarjetas regalo|cartoes presente)\b"),
    "extortion": pattern(r"\b(?:ricatto|diffonder\w*|video privato|sextortion|blackmail|private video|chantage|video privee?|extorsion|video privado|chantagem|extorsao)\b"),
    "recovery": pattern(r"\b(?:recupero fondi|recuperare i fondi|recover your funds|fund recovery|recuperation de fonds|recuperar (?:tus |sus |os )?fondos|recuperacao de fundos)\b"),
    "remote": pattern(r"\b(?:anydesk|teamviewer|rustdesk|accesso remoto|remote access|acces a distance|acceso remoto|acesso remoto)\b"),
    "secret": pattern(r"\b(?:non dirlo|mantieni il segreto|non parlarne|keep (?:it |this )?secret|do not tell|don.t tell|ne (?:le )?dis (?:a )?personne|no (?:se lo )?digas|mantenha segredo|nao conte)\b"),
    "authority": pattern(r"\b(?:banca|bank|banque|banco|polizia|police|policia|inps|agenzia (?:delle )?entrate|poste italiane|amazon|paypal|microsoft|apple)\b"),
    "advice": pattern(r"\b(?:non (?:ti )?(?:chiedera|chiediamo|condividere|inviare|comunicare)|mai (?:condividere|inviare|comunicare)|never (?:share|send|provide|ask)|will never ask|ne (?:communiquez|partagez|demande) jamais|nunca (?:compartas|envies|pedira|partilhe|envie|solicita)|nao (?:partilhe|envie|compartilhe))\b"),
    "short_url": pattern(r"\b(?:bit\.ly|tinyurl\.com|t\.co|cutt\.ly|rb\.gy|is\.gd)/"),
    "link": pattern(r"(?:https?://|\bwww\.)[^\s<>\"']{1,2048}"),
    "iban": pattern(r"\b[a-z]{2}[0-9]{2}(?:[ ]?[a-z0-9]){11,30}\b"),
    # A toll, parcel, refund or fine alone says nothing about a sender.
    # Look for a call to act via a provided link, not a generic receipt.
    "notice": pattern(r"\b(?:pedagg\w*|giacenza|pacco|rimbors\w*|multa|sanzione|verbale|toll|parcel|refund|fine|peage|colis|remboursement|amende|peaje|paquete|reembolso|portagem|encomenda)\b"),
    "invitation": pattern(r"\b(?:salda|regolarizza|sblocca|apri|paga|richiedi|ritira|clicca|riscuoti|aggiorna|conferma|pay|settle|claim|click|update|confirm|debloquez|reglez|payez|reclamez|cliquez|confirmez|pague|reclama|pulse|actualiza|confirma|clique|solicite|atualize)\b"),
    "voucher": pattern(r"\b(?:gift[ -]?card|cart[ae] regalo|buon[oi] regalo|cartes?[ -]cadeaux?|tarjetas? regalo|cartao presente)\b"),
}

# Sentence/contrast boundaries prevent a genuine warning in one clause from
# whitelisting an unrelated credential request elsewhere in the message. This
# remains a bounded rule, not semantic understanding or a guarantee.
CLAUSE_BREAKS = pattern(r"[.!?;,\[\]]+|\b(?:ma|but|however|mais|pourtant|pero|sin embargo|mas|porem|contudo)\b")

# A nearby instruction is stronger than a keyword. Only allow short, explicit
# connectors between the verb and its object, including OCR line breaks.
SHARE = (
    r"\b(?:invia(?:ci|mi|re)?|manda(?:ci|mi|re)?|comunica(?:ci|mi|re)?|condividi|condividere|"
    r"trasmetti|leggi(?:mi|ci)?|detta(?:mi|ci)?|gira(?:mi|ci)?|fornisci|fornire|"
    r"inserisci|inserire|digita|digitare|conferma(?:re)?|"
    r"send|share|enter|provide|confirm|forward|read|give|tell|submit|"
    r"envoy(?:ez|er)|envoie|saisi(?:s|ssez|r)|communique(?:z|r)?|partagez|transmettez|indiquez|"
    r"envi(?:a|e|ame|eme|anos|enos|ar|es)|comparte|compartas?|dime|introduce|introduzca|"
    r"partilhe|compartilhe|digite|forneca|informe|indica|confirmez?)"
)
FILLERS = (
    r"(?: (?:subito|ora|immediatamente|qui|via sms|in chat|me|us|now|here|immediately|"
    r"nous|ici|maintenant|ahora|agora|il|la|lo|i|le|tuo|tua|tuoi|suo|sua|un|una|the|your|an|"
    r"les|votre|ton|ta|el|tu|su|o|a|seu|codice|code|codigo)){0,5} (?:l['’] ?)?"
)
SHARE_OBJECT = pattern(SHARE + FILLERS + r"$")
REMOTE_REQUEST = pattern(
    r"\b(?:installa(?:re)?|scarica|concedi|consenti|attiva|abilita|apri|fornisci|"
    r"install|download|grant|allow|enable|open|give|provide|installez|telechargez|autorisez|activez|"
    r"instala|instale|descarga|permite|permita|concede|conceda|habilita|habilite|baixe)"
    + FILLERS + PATTERNS["remote"].pattern
    + "|" + SHARE + FILLERS + r"(?:id (?:di |de )?)?(?:anydesk|teamviewer|rustdesk)\b"
)
PAYMENT_CHANGE = pattern(
    r"\b(?:paga(?:re)?|salda|(?:fai|effettua|invia|esegui) (?:il|un) (?:bonifico|pagamento)|"
    r"pay|(?:send|make) (?:the |a )?(?:payment|transfer)|payez|reglez|effectuez (?:le|un) virement|"
    r"pague|transfiere|transfira|(?:faca|haz|realiza) (?:a|la) transferencia)"
    r"(?: (?:ora|subito|la fattura|the invoice|now|la facture|la factura|a fatura|agora|ahora)){0,2}"
    r" (?:sul|al|su|alle|sulle|a|to|using|sur|au|para|na|no) (?:il |nostro |nostre |the |our |le |notre |el |a |o )?"
    r"(?:nuov[oae]|new|nouveau|nouvel|nuev[oa]|nov[oa]) (?:iban|conto|coordinate bancarie|"
    r"bank account|account|bank details|rib|compte|cuenta|conta)\b"
)
VOUCHER_CODE = pattern(SHARE + FILLERS + r"(?:codic[ei]|codes?|codigos?)\b")
PAYMENT_CHANNEL = pattern(
    r"\b(?:versamento|paga(?:mento)?|pay(?:ment)?|paiement|payez|pago|pagamento|pague)"
    r" (?:dal|tramite|via|using|through|par|por|pelo|mediante|en) (?:il |the |le |el |o )?"
    r"(?:collegamento|link|lien|enlace) (?:contenuto|del messaggio|qui sotto|below|provided|"
    r"ci-dessous|fourni|adjunto|enviado|abaixo)\b"
)

# A direct request for banking information is distinct from a bank name, a
# payment receipt or a warning. Permit short OCR line wraps, never arbitrary
# intervening words, field labels or an unrelated sentence. Input is normalized.
BANK_REQUEST = pattern(
    r"\b(?:conferma|confermare|invia(?:ci|mi|re)?|manda(?:ci|mi|re)?|inserisci|inserire|"
    r"fornisci|fornire|comunica(?:ci|mi|re)?|aggiorna(?:re)?|verifica(?:re)?|"
    r"confirm|send|share|submit|enter|provide|update|verify|"
    r"confirm(?:e|ez|er)|envoy(?:ez|er)|envoie|saisi(?:s|ssez|r)|communique(?:z|r)?|"
    r"transmettez|indiquez|verifiez|"
    r"confirma(?:r)?|envi(?:a|e|anos|enos|ar)|comparte|comparta|introduce|introduzca|"
    r"facilita|facilite|actualiza|actualice|forneca|partilhe|compartilhe|digite|atualize)"
    r"(?:\s{1,8}(?:subito|immediatamente|adesso|ora|immediately|now|urgently|us|me|"
    r"immediatement|nous|ahora|ahora mismo|agora|imediatamente|"
    r"i|il|la|le|lo|tuo|tuoi|tue|suo|suoi|sue|your|the|les|votre|vos|tes|ton|"
    r"los|el|tu|tus|su|sus|o|os|seu|seus|sua|suas)){0,4}\s{1,8}"
    r"(?:dati\s{1,8}(?:bancari|(?:della\s+)?carta|del\s+conto)|coordinate\s+bancarie|"
    r"numero\s+(?:della\s+)?carta|(?:l['’])?iban|"
    r"(?:bank(?:ing)?(?:\s+account)?|(?:(?:credit|debit)\s+)?card)\s+(?:details|information|number|data)|"
    r"coordonnees\s+bancaires|donnees\s+bancaires|numero\s+de\s+carte|rib|"
    r"datos\s+(?:bancarios|de\s+(?:(?:la|tu|su)\s+)?tarjeta)|numero\s+de\s+tarjeta|"
    r"dados\s+(?:bancarios|do\s+cartao)|numero\s+do\s+cartao)\b"
)
BANK_WARNING = pattern(
    r"\b(?:non|mai|senza|evita|never|not|don['’]t|avoid|without|ne|pas|jamais|"
    r"no|nunca|nao|evite)(?:\s+(?:ti|si|devi|bisogna|di|ever|please|"
    r"debes|debe|de|nos|me|vous|lhe|deve|ask|you|to|chiediamo|chiedera)){0,4}\s+$"
)


def requested(rule, text):
    # Apply negation only to its own request, not the whole message.
    return any(not BANK_WARNING.search(text[max(0, match.start() - 72):match.start()])
               for match in rule.finditer(text))


async def analyze(message, cancel_event, deadline, disconnected=None):
    text = normalize(message)
    found = []
    flags = {}
    clauses = []
    clause = ""
    try:
        for name, rule in PATTERNS.items():
            if cancel_event.is_set():
                raise ScanCancelled()
            if time.monotonic() >= deadline:
                raise ScanTimedOut()
            if disconnected is not None and await disconnected():
                cancel_event.set()
                raise ScanCancelled()
            flags[name] = bool(rule.search(text))
            await asyncio.sleep(0)  # Cancellation can run between bounded steps.

        def add(key, points):
            found.append({"key": key, "points": points})

        credential_request = False
        credential_reference = False
        remote_request = payment_change = voucher_code = payment_channel = False
        clauses = CLAUSE_BREAKS.split(text)
        for index, clause in enumerate(clauses):
            if index % 64 == 0:
                if cancel_event.is_set():
                    raise ScanCancelled()
                if time.monotonic() >= deadline:
                    raise ScanTimedOut()
                if disconnected is not None and await disconnected():
                    cancel_event.set()
                    raise ScanCancelled()
                await asyncio.sleep(0)
            clause = " ".join(clause.split())
            if flags["remote"] and requested(REMOTE_REQUEST, clause):
                remote_request = True
            if requested(PAYMENT_CHANGE, clause):
                payment_change = True
            if flags["voucher"] and PATTERNS["voucher"].search(clause) and requested(VOUCHER_CODE, clause):
                voucher_code = True
            if flags["notice"] and requested(PAYMENT_CHANNEL, clause):
                payment_channel = True
            if credential_request:
                continue
            for term in PATTERNS["credential"].finditer(clause):
                prefix = clause[max(0, term.start() - 112):term.start()]
                share = SHARE_OBJECT.search(prefix)
                if share and not BANK_WARNING.search(prefix[:share.start()]):
                    credential_request = credential_reference = True
                    break
                elif not share and not PATTERNS["advice"].search(prefix):
                    credential_reference = True
        if credential_request:
            add("credential_request", 40)
        elif credential_reference:
            add("credential_reference", 8)
        bank_request = requested(BANK_REQUEST, text)
        if bank_request:
            add("bank_data_request", 30)
        if flags["urgency"]:
            add("urgency", 12)
        if flags["threat"] and flags["urgency"]:
            add("account_pressure", 18)
        if flags["money"] and (flags["urgency"] or flags["threat"]):
            add("payment_pressure", 25)
        if flags["prize"] and flags["money"]:
            add("prize_payment", 30)
        if flags["prize"] and flags["voucher"] and not flags["money"]:
            add("prize_voucher", 25)
        if flags["notice"] and flags["link"] and flags["invitation"]:
            add("notice_link", 20)
        elif payment_channel:
            add("payment_channel", 20)
        if payment_change:
            add("payment_change", 30)
        if voucher_code:
            add("voucher_code", 30)
        if flags["crypto"] and flags["money"]:
            add("irreversible_payment", 25)
        if flags["extortion"]:
            add("extortion", 40)
        if flags["recovery"] and flags["money"]:
            add("fund_recovery", 25)
        if remote_request:
            add("remote_access", 35)
        if flags["secret"]:
            add("secrecy", 15)
        if flags["authority"] and (flags["threat"] or credential_request):
            add("authority_pressure", 15)
        if flags["short_url"]:
            add("shortened_link", 12)
        # HTTPS on its own is not a fraud indicator. No network lookup occurs.
        if flags["link"] and (flags["urgency"] or credential_reference):
            add("link_with_pressure", 15)
        if flags["iban"] and flags["money"] and not bank_request:
            add("bank_details", 8)
        score = min(100, sum(item["points"] for item in found))
        band = "high" if score >= 60 else "medium" if score >= 30 else "low"
        recommendations = ["verify_independently", "do_not_share_secrets"]
        if bank_request:
            recommendations.insert(0, "protect_bank_data")
        if any(item["key"] in ("payment_pressure", "prize_payment", "prize_voucher", "irreversible_payment", "fund_recovery", "bank_details", "payment_change", "payment_channel", "voucher_code") for item in found):
            recommendations.append("pause_payment")
        if flags["link"] or flags["remote"]:
            recommendations.append("avoid_links_and_remote_access")
        if flags["extortion"]:
            recommendations.append("seek_qualified_help")
        if not found:
            recommendations.append("absence_is_not_safety")
        if time.monotonic() >= deadline:
            raise ScanTimedOut()
        if cancel_event.is_set():
            raise ScanCancelled()
        return {
            "score": score, "band": band, "indicators": found,
            "recommendations": recommendations, "engine": ENGINE,
            "limitations": ["heuristic_not_probability", "no_sender_or_link_verification", "text_only_no_guarantee"],
        }
    finally:
        # Reference release is NOT a certified physical RAM overwrite.
        text = ""
        message = ""
        clause = ""
        clauses.clear()
        flags.clear()
