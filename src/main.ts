import "./style.css";
import { Game } from "./game/Game";

const host = document.querySelector<HTMLElement>("#app");
if (!host) {
  throw new Error("#app root missing");
}

new Game(host);
