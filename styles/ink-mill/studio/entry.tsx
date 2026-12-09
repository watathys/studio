// `pnpm studio` opens Remotion Studio on this style: the sample shot lists, five hooks each.
import React from "react";
import { registerRoot } from "remotion";
import { PackRoot } from "@lore/style-sdk";
import pack from "../src/pack";

registerRoot(() => <PackRoot pack={pack} />);
