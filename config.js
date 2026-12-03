/* Firebase ayarları. Firebase konsolundaki "Proje ayarları → Web uygulaması"
   bölümünden kopyalanan değerler buraya yapıştırılır. Bu değerler gizli değildir;
   güvenliği veritabanı kuralları sağlar (bkz. Nokia_Quiz/KURULUM.md).
   Boş bırakılırsa quiz "yerel mod"da çalışır: yalnızca aynı tarayıcıdaki
   sekmeler ve prova öğrencileri bağlanır. */
window.QUIZ_FIREBASE = {
  apiKey: "AIzaSyDjdnE5kRRl5IT60bkuWwZRjbASu0EVJFM",
  authDomain: "case-analysis-fc806.firebaseapp.com",
  databaseURL: "https://case-analysis-fc806-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "case-analysis-fc806",
  appId: "1:1085922218433:web:45443395a644ebadcc1f40"
};
/* Örnek:
window.QUIZ_FIREBASE = {
  apiKey: "…",
  authDomain: "…firebaseapp.com",
  databaseURL: "https://…europe-west1.firebasedatabase.app",
  projectId: "…",
  appId: "…"
};
*/
/* Öğrencilerin açacağı adres (karekod bu adrese PIN ekler) */
window.QUIZ_PLAYER_URL = 'https://conmac07.github.io/nokia-quiz/';
