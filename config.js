/* Bill Of Sale (Dummy) settings. Same Google client and token Worker as SA Hub / VSO Order / Follow Up Cust (not secrets).
   drive.js reads window.HUB_CONFIG. Scope drive.file: the app only sees the file it created itself ("Data Bill of Sale"),
   kept in the shared Drive folder "SA Hub Data". The origin is https://mohdridzuan87.github.io, so the Google sign-in
   already made in SA Hub is reused when this app runs inside SA Hub. */
window.HUB_CONFIG = {
  googleClientId: "257910466877-hrdm7uu70uskqnamkk3232gbefpvi92m.apps.googleusercontent.com",
  tokenServer: "https://fuc-token.mohdridzuanjasni.workers.dev",
  driveFileName: "Data Bill of Sale",
  driveFolderName: "SA Hub Data"
};
