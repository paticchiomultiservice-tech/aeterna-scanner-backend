import {attachReview} from './access-review.mjs';
// The guide never reads the customer's data. Opening and closing it keeps
// the underlying form, tab and scroll position intact.
const index = ['today','plan','scanner','passport','simulator','care','updates','security'];
const copy = {
 it: [
  ['Guida rapida','Da dove comincio?','Chiudi','Apri questa sezione'],
  ['Qual è la prima cosa da fare?','Vai in «Oggi». In alto trovi «Il tuo prossimo passo». Se non apri la pagina, il riquadro non fa controlli e non invia messaggi.','Premi il pulsante nel riquadro. Fai una cosa alla volta. Puoi riaprire la guida quando vuoi.','Segna una prova come fatta solo dopo averla eseguita.'],
  ['Che cosa ho comprato?','Apri Il mio piano e cerca il tuo ordine.','Controlla piano, moduli e stato. Apri il Libretto delle consegne per vedere chi se ne occupa e quando.','Se leggi “Da definire”, chiedi conferma ad AETERNA. Una prova da sola non attiva servizi.'],
  ['Ho ricevuto un messaggio sospetto','Apri Scanner. Incolla il messaggio oppure scegli una foto e premi “Estrai testo sul dispositivo”.','Rileggi il testo. Togli nomi, codici e dati privati prima di inviarlo per il controllo.','Leggi i segnali e verifica con un contatto che conosci. Il numero non è una percentuale di truffa.'],
  ['Come preparo la Capsula?','Apri Passaporto e scegli Capsula Prima ora. Scrivi chi chiamare e una sola cosa da fare.','Spunta solo ciò che può leggere chiunque trovi la scheda. Rileggi l’anteprima.','Tieni per te il file «Salva il mio lavoro». Mostra solo la scheda da stampare alla persona scelta. Segna solo ciò che avete provato.'],
  ['Se oggi perdessi il telefono?','Apri Prove e scegli il telefono non disponibile.','Pensa a come entreresti nella tua email. Anche la seconda strada richiede lo stesso telefono?','Prova un’altra strada autorizzata. Tieni il telefono acceso e non condividere codici.'],
  ['È cambiato chi mi aiuta','In Oggi apri “È cambiato qualcosa?” e scegli “Persona di fiducia”.','Rivedi compiti e permessi. Chi subentra deve provare con il proprio accesso.','Apri il diario nel Passaporto. Una vecchia prova non vale per il nuovo incarico.'],
  ['Dove leggo gli avvisi?','Apri la campanella.','In Da fare trovi gli interventi richiesti. In Novità trovi i consigli generali.','Per le comunicazioni del percorso torna qui. Il codice di accesso arriva ancora via email.'],
  ['Come controllo i miei accessi?','Ogni sei mesi rivedi chi ha accesso, i dispositivi e le alternative di recupero.','Se sospetti che una password sia stata rubata, cambiala sul sito ufficiale del servizio e chiudi le altre sessioni.','Per Pulse usa il codice email. Se non arriva, controlla indirizzo e spam, poi richiedine uno nuovo. Non condividere mai il codice.']
 ],
 en: [
  ['Quick guide','Where do I start?','Close','Open this section'],
  ['What should I do first?','Open Today and read “Your next step”. If you stay away, this panel runs no checks and sends no messages.','Use its button and follow the steps.','Only mark a test as done if you actually tried it.'],
  ['What did I buy?','Open your plan and find the order.','Check the plan, add-ons and status. Expand the delivery record to see who is responsible and when it is due.','Ask AETERNA about any missing details. An exercise alone never activates a service.'],
  ['I got a suspicious message','Open Scanner. Paste the message or choose a photo and extract the text on your device.','Read it and remove names, codes and private details before sending it for analysis.','Check the signs with a contact you know. The score is not a probability of fraud.'],
  ['How do I make a Capsule?','Open Passport and choose the first-hour Capsule. Add a contact and one action.','Tick only what anyone finding the card may read. Check the preview.','Keep the backup private. Try the card with the person you chose and record what you actually tested.'],
  ['What if I lost my phone?','Open Tests and select the missing phone.','How would you access your email? Does the alternative need that same phone?','Try another approved route. Keep your phone on and never share codes.'],
  ['Someone else will help me','In Today, open the changes section and pick the trusted person.','Check tasks and permissions. The new person must try with their own access.','See the Passport diary. A previous test does not cover the new role.'],
  ['Where are my updates?','Open the bell.','To do lists actions. News contains general tips.','Visit here for updates. Sign-in codes still arrive by email.'],
  ['How do I review access?','Every six months check permissions, devices and recovery options.','If you suspect a stolen password, change it on the official site and sign out other sessions.','Use your email code for Pulse. If it is missing, check the address and spam, then request a new one. Never share it.']
 ],
 fr: [
  ['Guide rapide','Par où commencer ?','Fermer','Ouvrir cette rubrique'],
  ['Que faire en premier ?','Ouvrez Aujourd’hui et lisez « Votre prochaine étape ». En votre absence, cette section ne lance aucun contrôle et ne vous envoie aucun message.','Utilisez son bouton et suivez les étapes.','Ne marquez un essai comme fait qu’après l’avoir réalisé.'],
  ['Qu’ai-je acheté ?','Ouvrez votre formule et trouvez la commande.','Vérifiez la formule, les options et le statut. Consultez le carnet des livraisons pour voir le responsable et la date.','Demandez à AETERNA de préciser les points en attente. Un exercice seul ne déclenche aucun service.'],
  ['J’ai reçu un message suspect','Dans Scanner, collez le message ou choisissez une photo et extrayez le texte sur votre appareil.','Relisez le texte et retirez les noms, codes et données privées avant l’envoi.','Vérifiez les indices auprès d’un contact connu. Le score n’est pas une probabilité de fraude.'],
  ['Comment préparer la Capsule ?','Ouvrez le Passeport et la Capsule. Écrivez un contact et une seule action.','Cochez seulement ce que chacun peut lire. Vérifiez l’aperçu.','Gardez la sauvegarde pour vous. Testez la fiche avec la personne choisie et notez le résultat réel.'],
  ['Et si je perdais mon téléphone ?','Dans les essais, choisissez le téléphone indisponible.','Comment ouvrir votre messagerie ? La deuxième option nécessite-t-elle ce même téléphone ?','Essayez une autre voie autorisée sans éteindre le téléphone ni partager vos codes.'],
  ['La personne qui m’aide change','Dans Aujourd’hui, ouvrez les changements et choisissez la personne de confiance.','Revoyez les tâches et les droits. Le remplaçant doit essayer avec son propre accès.','Consultez le journal du Passeport. Un ancien essai ne valide pas le nouveau rôle.'],
  ['Où lire les actualités ?','Ouvrez la cloche.','Les actions et les conseils généraux sont séparés.','Revenez ici pour les nouveautés. Le code de connexion arrive toujours par e-mail.'],
  ['Comment revoir mes accès ?','Tous les six mois, vérifiez les droits, les appareils et les moyens de récupération.','En cas de vol suspecté, changez le mot de passe sur le site officiel et fermez les autres sessions.','Pour Pulse, utilisez le code par e-mail. Vérifiez l’adresse et les indésirables avant de le redemander. Gardez-le secret.']
 ],
 es: [
  ['Guía rápida','¿Por dónde empiezo?','Cerrar','Abrir esta sección'],
  ['¿Qué hago primero?','Abre Hoy y lee «Tu próximo paso». Si no abres la página, este panel no hace comprobaciones ni te envía mensajes.','Pulsa su botón y sigue los pasos.','Marca una prueba como hecha solo si la realizaste.'],
  ['¿Qué he comprado?','Abre tu plan y busca el pedido.','Revisa el plan, los módulos y el estado. Abre el registro de entregas para ver la persona responsable y la fecha.','Consulta a AETERNA si faltan datos. Un ejercicio por sí solo no activa un servicio.'],
  ['He recibido un mensaje sospechoso','En el escáner, pega el mensaje o elige una foto y extrae el texto en tu dispositivo.','Revisa y quita nombres, códigos y datos privados antes de enviar el texto.','Verifica los indicios con un contacto conocido. La puntuación no es una probabilidad de fraude.'],
  ['¿Cómo preparo la Cápsula?','Abre el Pasaporte y elige Cápsula. Escribe un contacto y una sola acción.','Marca solo lo que cualquiera pueda leer. Revisa la vista previa.','Guarda la copia de seguridad en privado. Prueba la ficha con la persona elegida y anota el resultado real.'],
  ['¿Y si pierdo el teléfono?','En Pruebas elige el teléfono no disponible.','¿Cómo entrarías en tu correo? ¿La otra opción depende de ese teléfono?','Prueba otra vía autorizada sin apagar el teléfono ni compartir códigos.'],
  ['Cambia la persona que me ayuda','En Hoy abre la sección de cambios y elige la persona de confianza.','Revisa tareas y permisos. Quien te sustituya debe probar con su propio acceso.','Consulta el diario del Pasaporte. La prueba anterior no cubre el nuevo encargo.'],
  ['¿Dónde leo los avisos?','Abre la campana.','Separa las tareas pendientes de los consejos generales.','Consulta aquí las novedades. El código de acceso sigue llegando por correo.'],
  ['¿Cómo reviso mis accesos?','Cada seis meses revisa permisos, dispositivos y opciones de recuperación.','Si sospechas que han robado una contraseña, cámbiala en el sitio oficial y cierra las demás sesiones.','Para Pulse usa el código enviado por correo. Comprueba la dirección y el correo no deseado antes de pedir otro. No lo compartas.']
 ],
 pt: [
  ['Guia rápido','Por onde começo?','Fechar','Abrir esta secção'],
  ['O que faço primeiro?','Abra Hoje e leia «O seu próximo passo». Se não abrir a página, esta secção não faz verificações nem envia mensagens.','Use o botão e siga os passos.','Só marque um teste como feito depois de o realizar.'],
  ['O que comprei?','Abra o plano e procure a encomenda.','Confira o plano, os módulos e o estado. No registo de entregas veja o responsável e a data.','Pergunte à AETERNA se faltarem dados. Um exercício por si só não ativa serviços.'],
  ['Recebi uma mensagem suspeita','No scanner, cole a mensagem ou escolha uma foto e extraia o texto no dispositivo.','Leia e retire nomes, códigos e dados privados antes de enviar o texto.','Confirme os sinais com um contacto conhecido. A pontuação não é uma probabilidade de fraude.'],
  ['Como preparo a Cápsula?','Abra o Passaporte e escolha a Cápsula. Escreva um contacto e uma ação.','Marque apenas o que qualquer pessoa pode ler. Confira a pré-visualização.','Mantenha a cópia de segurança privada. Teste a ficha com a pessoa escolhida e registe o resultado real.'],
  ['E se perder o telefone?','Nos testes escolha o telefone indisponível.','Como abriria o seu email? A alternativa exige esse mesmo telefone?','Teste outra via autorizada sem desligar o telefone nem partilhar códigos.'],
  ['Mudou a pessoa que me ajuda','Em Hoje abra as alterações e escolha a pessoa de confiança.','Reveja tarefas e permissões. A nova pessoa deve testar com o seu próprio acesso.','Veja o diário do Passaporte. O teste antigo não vale para a nova função.'],
  ['Onde leio os avisos?','Abra o sino.','Veja as tarefas pendentes e as sugestões gerais em áreas separadas.','Consulte aqui as novidades. O código de acesso continua a chegar por email.'],
  ['Como revejo os acessos?','A cada seis meses confira permissões, dispositivos e opções de recuperação.','Se suspeitar de roubo, altere a palavra-passe no site oficial e encerre as outras sessões.','No Pulse use o código por email. Confira o endereço e o spam antes de pedir outro. Não o partilhe.']
 ]
};

export const guideTitle = locale => (copy[locale] || copy.it)[0][0];

export function openGuide(locale, navigate) {
 const [[title,question,close,action], ...rows] = copy[locale] || copy.it;
 const dialog=document.createElement('dialog');
 dialog.className='ae-guide';
 dialog.id='quick-guide';
 dialog.setAttribute('aria-labelledby','guide-heading');
 const header=document.createElement('header');
 const heading=document.createElement('h2');
 heading.id='guide-heading';
 heading.textContent=title;
 const exit=document.createElement('button');
 exit.type='button';
 exit.textContent=close+' ×';
 exit.addEventListener('click',()=>dialog.close());
 header.append(heading,exit);
 const intro=document.createElement('p');
 intro.textContent=question;
 dialog.append(header,intro);
 for (const [i, [label,...steps]] of rows.entries()){
   const section=document.createElement('details');
   section.name='help-topic';
   const summary=document.createElement('summary');
   summary.textContent=label;
   const list=document.createElement('ol');
   for(const tip of steps){
     const line=document.createElement('li');
     line.textContent=tip;
     list.append(line);
   }
   section.append(summary,list);
   if(index[i]!=='security'){
     const button=document.createElement('button');
     button.type='button';
     button.textContent=action+' →';
     button.addEventListener('click',()=>{dialog.close();navigate(index[i]==='care'?'today':index[i]);});
     section.append(button);
   }else if(!document.documentElement.hasAttribute('data-preview-case'))attachReview(section,locale);
   dialog.append(section);
 }
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 document.body.append(dialog);
 dialog.showModal();
}
