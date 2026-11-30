# Pulse 365™ · Accesso con password personale

**Decisione del 30 novembre 2026. Implementazione sospesa al controllo dell’archivio credenziali (requisito 7).** Nel repository esaminato manca un database persistente configurato per l’identità o un gestore d’identità già integrato. Il ramo contiene la proposta e il collaudo previsto. Il portale continua a usare il codice email esistente. Nessun cliente deve impostare una password in questa versione.

## Evidenze del controllo preliminare

Revisione esaminata di `main` · `fe5b2f0db7ef8f7b44089ce89bfb86c455ac5305`. L’inventario Git contiene 85 file. L’ispezione riguarda codice e configurazione versionati. Un eventuale servizio privato già disponibile va identificato dal responsabile dell’infrastruttura.

| Componente | Riscontro |
| --- | --- |
| Deployment | Un servizio web Python su Render Free, un’istanza e un worker. Il manifesto dichiara origine, URL gateway e segreti di servizio. Nessun database o volume persistente configurato. I file locali di Render Free possono andare persi al riavvio, alla sospensione e al deploy. [Manifesto](render.yaml) · [Persistenza su Render](https://render.com/docs/free#local-files-lost-on-redeploy) |
| Backend | La configurazione accetta un gateway Google Apps Script. Il trasporto firma le richieste con HMAC. Le dipendenze e il codice applicativo non mostrano un adattatore a un archivio di credenziali o a un servizio d’identità. I segreti di servizio autenticano i componenti. [Impostazioni](settings.py) · [Trasporto](gateway.py) · [Dipendenze](requirements.txt) |
| Codice email e sessioni | Dopo la verifica del codice, FastAPI invia al gateway l’impronta della sessione da creare. Se il gateway accetta, consegna al browser il cookie di accesso e rende disponibile il token CSRF. Il logout riguarda quel cookie. La copia di lavoro del gateway del 16 novembre usa fogli per i dati operativi. La revisione effettivamente in esercizio andrà confrontata con la copia. [Verifica e logout](https://github.com/paticchiomultiservice-tech/aeterna-scanner-backend/blob/fe5b2f0db7ef8f7b44089ce89bfb86c455ac5305/app.py#L489) |

Un hash con sale è ancora un dato di autenticazione sensibile. Un foglio condiviso con chi gestisce ordini e quote aumenterebbe le persone e i processi in grado di leggerlo o sostituirlo. RAM e file del servizio web non garantiscono durata e revoca coerente dopo un riavvio. JSON, storage del browser e cookie sono esclusi dall’archiviazione delle credenziali. Sul ramo non sono stati creati archivi né introdotti servizi o costi.

## Proposta prima del codice

**Responsabilità.** Collegare la credenziale all’identificativo immutabile del cliente esistente. Il gateway conserva la responsabilità di stabilire account attivo, piano, livello, scadenza, saldo Scanner e servizi abilitati. Il server deve poter ottenere dal gateway l’ID e la casella verificata associata tramite un contratto firmato e versionato. Nessuna creazione di clienti al login, nessun accorpamento automatico di indirizzi ambigui. Il browser invia email e password via HTTPS a FastAPI. Solo la componente di autenticazione vede la password per il tempo necessario alla verifica. Il gateway commerciale non la riceve.

| Operazione | Decisione del server e risultato per il cliente |
| --- | --- |
| Primo accesso | «Primo accesso?» avvia una richiesta con risposta pubblica generica. Il codice arriva soltanto alla casella associata a un cliente idoneo, ancora privo di password. La verifica emette un’autorizzazione breve con il solo scopo di impostare la prima password. Con tale autorizzazione servizi, Scanner, profilo e area riservata restano inaccessibili. Abbandonare la pagina lascia l’account idoneo a un nuovo tentativo. Una sola transazione consuma l’autorizzazione, ricontrolla l’assenza di credenziali e registra il primo hash. Solo dopo il commit «Salva ed entra» emette una sessione nuova e apre «Oggi». |
| Accessi successivi | «Email», «Password», «Accedi». Il server controlla credenziale e stato dell’account, emette una sessione e apre «Oggi». Invii email per questo percorso: zero. Un account attivato rifiuta l’impostazione iniziale anche con un vecchio codice o con due schede aperte. I client precedenti devono ricevere una risposta che impedisca l’accesso completo mediante il vecchio contratto OTP. |
| Cambio dall’area | «Cambia password» richiede sessione valida, protezione CSRF e password attuale. Sostituzione dell’hash e incremento della versione di sicurezza avvengono insieme. Si può emettere una sessione sostitutiva sul dispositivo corrente dopo il commit. Un cambio forzato invalida tutte le sessioni precedenti. |
| Recupero | «Password dimenticata?» risponde nello stesso modo per indirizzi esistenti e sconosciuti. Per un account attivato, il server invia un codice alla casella già verificata. La verifica abilita unicamente il recupero della password per quell’account. In una transazione, il server consuma l’autorizzazione, salva il nuovo hash e incrementa la versione di sicurezza. Seguono notifica di recupero e nuovo login esplicito. |
| Perdita sia dell’email sia della password | Mostrare l’assistenza. Il QR, la sua fotografia e la parola di un referente non costituiscono prova dell’identità. Un eventuale recupero assistito richiede una procedura verificata con tracciamento e revisione umana. |

**Archivio proposto.** Un database transazionale già disponibile e autorizzato, con accesso server a privilegi minimi, connessione protetta, backup e ripristino provato. Conservare la credenziale per ID account con vincolo di unicità, hash e parametri, versione di sicurezza e data di modifica. Tenere nell’archivio protetto anche le impronte dei segreti di sessione e delle autorizzazioni temporanee, con account, scopo, scadenza, stato di consumo e limiti ai tentativi. Per i codici brevi, usare un verificatore con chiave di servizio distinta dall’archivio. Un nuovo invio sostituisce la precedente prova dello stesso scopo. Consumo monouso e controllo della versione devono resistere a richieste simultanee e riavvii.

**Hashing.** Per lo stack Python la scelta proposta è Argon2id tramite `argon2-cffi`, open source con licenza MIT, utilizzabile senza canone. La libreria genera un sale casuale per ciascun hash e conserva algoritmo e parametri nel verificatore. Calibrare il costo su RAM, CPU e concorrenza reali in staging, partendo almeno dalla raccomandazione OWASP di 19 MiB, due iterazioni e parallelismo uno. Verificare la necessità di rehash dopo un login riuscito. La libreria è una proposta, non una dipendenza installata. [Libreria](https://argon2-cffi.readthedocs.io/en/stable/) · [Licenza](https://pypi.org/project/argon2-cffi/) · [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)

**Inserimento e protezione dagli abusi.** Prevedere 15–128 punti di codice Unicode, spazi inclusi, con trattamento Unicode coerente a creazione e verifica. Evitare troncamento e regole obbligatorie su maiuscole o simboli. Al momento della scelta, rifiutare password comuni o compromesse mediante una lista controllata localmente. Consentire incolla, autofill e gestori personali con campi `current-password` e `new-password`. Alla chiusura o all’invio, svuotare i campi dell’app. Escludere password, codici e token da URL, telemetria, errori, log e storage applicativo. [NIST SP 800-63B-4, §3.1.1](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#passwords)

Prevedere limiti coordinati e persistenti per account pseudonimizzato, origine attendibile, challenge e carico complessivo su login, primo ingresso, reinvio, verifica e reset. Applicarli prima del lavoro Argon2id costoso. Come valori iniziali da provare in staging, usare codici di dieci minuti, cinque tentativi per codice e autorizzazioni ristrette di cinque minuti. Login con email sconosciuta e login con password errata devono produrre stesso stato e stesso messaggio, con lavoro di verifica comparabile. Per invii email, disaccoppiare la risposta pubblica dalla consegna, limitare i reinvii e controllare anche tempi, intestazioni e comportamento dei limiti per indirizzi nuovi, esistenti e già attivati. [OWASP Forgot Password](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)

**Sessioni e servizi.** Il cookie contiene solo un segreto opaco casuale con `Secure`, `HttpOnly`, `SameSite` e ambito host. Ogni sessione server è associata all’ID account e alla versione di sicurezza corrente. Verificare versione, scadenze, revoca e stato dell’account su ogni richiesta protetta, anche dopo riavvio o da un altro worker. Una sessione creata da un login contemporaneo al reset deve essere legata alla versione effettivamente verificata. Se l’autorità non è disponibile, negare l’operazione protetta. Conservare i controlli di origine e CSRF sulle scritture.

Prima dell’attivazione congiunta, adeguare il contratto FastAPI–gateway. Il solo cambio di interfaccia lascerebbe funzionante l’attuale verifica OTP con apertura di sessione. Gestire esplicitamente anche i cookie emessi prima della migrazione, ad esempio invalidandoli al passaggio di autorità. Il gateway deve ricevere solo operazioni interne firmate per l’account autorizzato. Controllare l’autorizzazione anche alla conferma delle transazioni sensibili e nel percorso di pulizia Scanner che oggi può consultare un’operazione in memoria. Mantenere idempotenza, annullamento e rilascio delle prenotazioni pendenti. Un rollback dopo l’attivazione deve preservare revoche e account già protetti, senza riaprire l’accesso OTP completo per questi clienti. [Servizi e sessione](https://github.com/paticchiomultiservice-tech/aeterna-scanner-backend/blob/fe5b2f0db7ef8f7b44089ce89bfb86c455ac5305/app.py#L404) · [Scanner](https://github.com/paticchiomultiservice-tech/aeterna-scanner-backend/blob/fe5b2f0db7ef8f7b44089ce89bfb86c455ac5305/app.py#L544)

## QR e passkey · analisi

- **Capsula.** Il QR contiene il testo pubblico scelto per quella copia, con identificativo, data, scenario ed eventuali campi e servizi selezionati. Lo stesso testo viene stampato accanto al quadrato e si può leggere senza telefono. Chiunque abbia la scheda può leggerla o copiarla. Il QR non autentica una persona. [Composizione](web/capsule-model.mjs) · [Stampa](web/capsule-panel.js)
- **Demo «QR di continuità».** Il lettore verifica la firma ES256 con una chiave pubblica conosciuta e controlla identificativo, ambito, revisione, validità e ritiri conosciuti tramite bollettino. La carta riporta caso, passi, revisione e scadenza. Senza telefono si possono seguire i passi stampati. La firma copre i metadati del QR e non attesta l’identità del portatore o il testo delle istruzioni stampate. Offline il lettore conosce soltanto l’ultimo bollettino disponibile. [Scheda della demo](https://github.com/paticchiomultiservice-tech/aeterna-guardian-configurator/blob/0c058f0490acc36f70683a9bee52d61b8f6ba3a2/qr-continuita.html#L100) · [Verifica](https://github.com/paticchiomultiservice-tech/aeterna-guardian-configurator/blob/0c058f0490acc36f70683a9bee52d61b8f6ba3a2/qr-continuita.html#L1074)
- **Passkey futura.** Dopo una verifica personale recente, associare ciascuna credenziale WebAuthn alla persona corretta. Il server conserva identificativo e chiave pubblica. All’accesso controlla challenge monouso, origine, RP ID, firma e verifica dell’utente. Ogni referente entra con il proprio accesso e riceve esclusivamente i permessi assegnati, revocabili. La passkey di un familiare non diventa la credenziale del titolare. Nessuna modifica ai QR o implementazione passkey in questa consegna. [W3C Web Authentication](https://www.w3.org/TR/webauthn-3/)

## Verifiche eseguite e istruzioni

Dalla radice del repository, sul ramo di revisione, con Git, Python 3 e Node.js:

```sh
git ls-tree -r --name-only fe5b2f0db7ef8f7b44089ce89bfb86c455ac5305
git diff --name-status fe5b2f0db7ef8f7b44089ce89bfb86c455ac5305 HEAD
python -B -m unittest -v test_phone_continuity
node --test phone-model.test.mjs
```

Il primo comando elenca gli 85 file della base. Il secondo deve mostrare la sola aggiunta di questo documento. Le suite esistenti hanno superato 7 test Python e 35 test JavaScript, con fixture sintetiche. Verificano il modello di continuità e la compatibilità dei dati del Passaporto.

**Interfaccia OTP esistente, 10 combinazioni superate su 10.** Chrome headless 158.0.8127.37 ha eseguito il percorso email → codice → «Oggi» → uscita, su desktop 1440 × 900 e viewport touch 390 × 844, in IT, EN, FR, ES e PT. Per ogni combinazione sono stati controllati lingua della pagina, pulsanti tradotti, raggiungibilità dei campi, assenza di scorrimento orizzontale e visualizzazione di 7 crediti sintetici. Zero eccezioni JavaScript e zero richieste della pagina verso origini esterne. La prova usa i file web del ramo e intercetta le API con risposte fittizie. Non contatta il backend, una casella email o un telefono fisico.

Per ripetere la matrice, scaricare lo script di collaudo `otp-ui.cjs` allegato alla consegna. Con Chrome e Playwright già disponibili sulla macchina di prova, eseguire `node percorso/otp-ui.cjs percorso/del/checkout`. Se lo script non trova Playwright tramite Node, impostare `AETERNA_QA_PLAYWRIGHT` al percorso del pacchetto locale. Questa opzione riguarda solo lo script di collaudo.

### Prova di chiusura da eseguire dopo lo sblocco

Ambiente isolato con archivio durevole autorizzato, gateway di prova e casella email di test. Usare due browser con profili separati e account sintetici, uno Scanner10 con credito residuo e uno Guardian con piano attivo. Annotare per ciascuno ID account, piano, livello, scadenza, illimitatezza, saldo e servizi abilitati prima di cominciare. Non avviare scansioni durante il confronto dei saldi.

1. Nel browser A avviare il primo ingresso, verificare il codice, tentare di leggere un servizio protetto e ricevere un diniego. Chiudere prima di salvare e ripartire con un nuovo codice. Selezionare «Salva ed entra» e verificare «Oggi».
2. Uscire da A. Accedere nel browser B con email e password. Verificare «Oggi» e zero messaggi email aggiuntivi. Aprire anche una sessione indipendente in A. Il vecchio codice e una nuova richiesta di primo accesso non devono consentire l’apertura di sessioni o la sostituzione della password attiva.
3. Avviare il recupero da una finestra disconnessa, ricevere un solo codice valido nella casella associata e impostare la nuova password. Prima di autenticarsi di nuovo, mantenere entrambi i vecchi cookie nei due profili. Chiamare una risorsa protetta come `GET /api/services` con ciascuno e verificare HTTP 401. Per `GET /api/session` verificare `authenticated: false`. Ripetere dopo riavvio. La vecchia password deve fallire e la nuova deve aprire «Oggi». Confrontare i dati commerciali e i servizi con i valori iniziali.
4. Verificare cambio con password attuale corretta e sbagliata, reset concorrenti, riuso e scadenza dei codici, limiti ai tentativi e risposte pubbliche equivalenti. Iniettare un errore tra verifica e salvataggio e ripetere la richiesta. Accertare che il vecchio codice non possa riacquistare validità e che il cliente possa ripartire dalla procedura appropriata. Provare la revoca durante una prenotazione Scanner su una fixture distinta.
5. Ripetere su desktop e telefono in italiano, inglese, francese, spagnolo e portoghese. Controllare etichette, tastiera, focus, incolla, autofill, messaggi e assistenza. Includere password di 14, 15, 64 e 128 caratteri, frasi con spazi e Unicode. Registrare browser, viewport o dispositivo fisico, risposte del server, numero di email e confronto dei saldi, senza registrare segreti.

**Esito password.** Sequenza completa, revoca su due dispositivi e confronto commerciale prima/dopo un recupero: non eseguiti. Il prerequisito di persistenza impedisce di realizzare il flusso su questo ramo. I 7 crediti visualizzati nel test OTP provengono dalla fixture e non dimostrano la conservazione del saldo dopo un recupero.

## Checklist per la revisione

| Voce | Consegna |
| --- | --- |
| File modificati | Aggiunto soltanto `ACCESSO-PASSWORD.md`. |
| Dipendenze e costi | Zero nuove dipendenze, servizi attivati o costi. Argon2id è documentato per la fase successiva. |
| Ambiente | Zero nuove variabili, chiavi o valori da impostare. |
| Schema e migrazioni | Nessuna modifica allo schema, migrazione o scrittura su account, piani, crediti e servizi. |
| Rischi aperti | Il portale corrente continua ad aprire una sessione tramite OTP. L’archivio credenziali, la revoca globale, il comportamento sotto carico e il ripristino non hanno una prova di esercizio per il nuovo flusso. |
| Revisione umana | Identificare un archivio o IdP già disponibile e autorizzato, con responsabile, controllo accessi, ripristino dimostrabile e condizioni economiche compatibili. Confermare il contratto della versione effettiva del gateway, il legame tra casella verificata e ID del cliente e il trattamento dei clienti con indirizzi ambigui. Approvare passaggio di autorità e rollback prima di implementare. |
| Distribuzione | Ramo di revisione. Nessun merge in `main` e nessun deploy in produzione. |
