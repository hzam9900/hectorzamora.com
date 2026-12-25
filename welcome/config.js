// Edit this file to change what the permanent /welcome QR code shows.
// The QR always points to https://hectorzamora.com/welcome; you do not need to replace it.
window.WELCOME_CONFIG = {
  // Choose "redirect", "message", or "html".
  mode: "message",

  // Used in redirect mode. Change this URL whenever you want the QR to lead somewhere else.
  redirectUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=RDdQw4w9WgXcQ&start_radio=1",
  redirectDelayMs: 2500,
  buttonLabel: "Open the YouTube video",

  // Used by redirect and message modes.
  eyebrow: "WELCOME",
  title: "A quick surprise, then back to business.",
  message: "Take a moment to explore my services and how I help organizations prepare for disruption.",

  // Used by message mode for an optional button.
  buttonUrl: "",
  
  // Used by html mode for any custom content you want to host at /welcome.
  // Example: '<h1>Happy Birthday!</h1><p>Have a wonderful day.</p>'
  customHtml: ""
};
