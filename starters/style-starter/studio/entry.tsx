// `pnpm studio` opens Remotion Studio on your style: the three sample shot lists, five hooks each, drawn by your
// components. Edit a set, save, and the preview updates.
import React from "react";
import { registerRoot } from "remotion";
import { PackRoot } from "@lore/style-sdk";
import pack from "../src/pack";

registerRoot(() => <PackRoot pack={pack} />);
