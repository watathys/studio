// The page the render loads: the pack (aliased to its built bundle) inside the SDK's Remotion root.
import React from "react";
import { registerRoot } from "remotion";
import { PackRoot } from "@lore/style-sdk";
import pack from "lore-pack";

registerRoot(() => <PackRoot pack={pack} />);
