export const THEME_KEY = "uv-poradce-motiv";
/** Skript před vykreslením – bez probliknutí světlého režimu. */
export const THEME_SCRIPT = `try{if(localStorage.getItem("${THEME_KEY}")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;
