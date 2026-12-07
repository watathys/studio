#!/usr/bin/env node
// `lore-style check | pack`: the same checks that run when you upload a style, on your own machine.
import { register } from "tsx/esm/api";

register();
await import("../src/node/cli.ts");
