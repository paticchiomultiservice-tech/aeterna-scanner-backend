// The file contains a calendar entry only. No account data, attendees or network calls.
const labels={
 it:['Scarica il promemoria semestrale','Apri il file nel calendario per ricordarti di controllare gli accessi. Non cambia le password.','Controlla accessi e dispositivi'],
 en:['Download a six-month reminder','Open the file in your calendar to review your access every six months. No passwords will change.','Review access and devices'],
 fr:['Télécharger le rappel semestriel','Ouvrez le fichier dans votre calendrier pour revoir vos accès tous les six mois. Aucun mot de passe ne change.','Vérifier les accès et les appareils'],
 es:['Descargar recordatorio semestral','Abre el archivo en tu calendario para revisar los accesos cada seis meses. No cambia contraseñas.','Revisar accesos y dispositivos'],
 pt:['Descarregar o lembrete semestral','Abre o ficheiro no calendário para rever os acessos a cada seis meses. As palavras-passe ficam iguais.','Rever acessos e dispositivos']
};
export function calendarReview(lang,now=new Date()){
  // Use local calendar dates. The 28th also exists in every subsequent February.
  const due=new Date(now.getFullYear(),now.getMonth()+6,Math.min(28,now.getDate()),12);
  const two=n=>String(n).padStart(2,'0');
  const date=String(due.getFullYear())+two(due.getMonth()+1)+two(due.getDate());
  const stamp=now.toISOString().slice(0,19).replace(/[-:]/g,'')+'Z';
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//AETERNA//Pulse 365//IT',
    'BEGIN:VEVENT','UID:pulse-access-review-'+date+'@aeternadigitallegacy.com',
    'DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+date,'RRULE:FREQ=MONTHLY;INTERVAL=6',
    'SUMMARY:'+(labels[lang]||labels.it)[2],'CLASS:PRIVATE','TRANSP:TRANSPARENT',
    'BEGIN:VALARM','TRIGGER:PT0S','ACTION:DISPLAY','DESCRIPTION:'+(labels[lang]||labels.it)[2],
    'END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n');
}
export function attachReview(section,lang){
  const [label,explanation]=labels[lang]||labels.it;
  const note=document.createElement('p');
  note.textContent=explanation;
  const button=document.createElement('button');
  button.type='button';
  button.textContent=label;
  button.addEventListener('click',()=>{
    const file=new Blob([calendarReview(lang)],{type:'text/calendar;charset=utf-8'});
    const link=document.createElement('a');
    link.href=URL.createObjectURL(file);
    link.download='AETERNA-accessi.ics';
    section.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  });
  section.append(note,button);
}
