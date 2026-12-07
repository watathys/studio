// react-three-fiber 8 declares its JSX elements on the global JSX namespace; with React 19's types they live on React.JSX.
import type { ThreeElements } from "@react-three/fiber";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements extends ThreeElements {}
  }
}
