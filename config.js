/* Zugang zu Supabase für Konten und Abgleich.
   Lune nutzt dasselbe Projekt wie armoire und Lumi: ein Konto für alle Apps.
   Der "anon public"-Schlüssel darf öffentlich sein (den geheimen Schlüssel NIE hier eintragen). */
window.LUNE_CONFIG = {
  supabaseUrl: "https://oguqbnggfoddmdeeyiym.supabase.co",
  supabaseKey: "sb_publishable_xGv7DkVj8iMQCAKCqBOlTQ_C_7VxcWp",
  // Links zu den anderen Apps (für "In Lumi öffnen" usw.)
  apps: { lumi: "https://marv1n120.github.io/Lumi/", armoire: "https://marv1n120.github.io/Armoire/" },
  // Impressum für die Datenschutzseite (dieselben Angaben wie bei armoire und Lumi)
  legal: {
    name: "Marvin Rohoff",
    strasse: "Alte Haselünner Straße 10",
    ort: "49808 Lingen",
    mail: "armoire303@yahoo.com"
  },
};
