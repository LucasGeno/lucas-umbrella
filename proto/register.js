// PROTOTYPE. Each module: draw(g, lit, pose) in a 100x100 box, REST (its pose at rest), make() -> toy.
// make.room: extra canvas LEFT of the box, in parts of the box (0..1). make.t({done,y,view,height,reach,clamp}) -> scroll value for pose/key.
import { pictures, HUBS, BUNCH } from "../js/pictures.js";
import { toys } from "../js/toys.js";
import * as nightflow from "./nightflow.js";
import * as basket from "./basket.js";
import * as press from "./press.js";
for (const [name, m] of Object.entries({ nightflow, basket, press })) {
  pictures[name] = m.draw;
  pictures[name].rest = m.REST;
  toys[name] = m.make;
}
pictures.farmcore.rest = BUNCH.map(([x, y]) => ({ x, y }));
pictures.importer.rest = HUBS.map(() => ({ turn: 0, blur: 0 }));
pictures.aslocals.rest = { door: 1, up: 1, side: 1 };
