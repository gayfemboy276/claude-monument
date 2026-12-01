import { SceneGate } from '../scene/SceneGate';
import { Loader } from './Loader';

// The fixed full-viewport box the canvas mounts into. It exists in the
// prerendered HTML so mounting the canvas later causes zero layout shift.
// The poster underneath is what no-JS, no-WebGL2 and reduced-motion visitors see.
export function Poster() {
  return (
    <div className="stage" aria-hidden="true">
      <div className="stage__poster" />
      <div className="stage__canvas" id="canvas-slot">
        <SceneGate />
      </div>
      <Loader />
    </div>
  );
}
