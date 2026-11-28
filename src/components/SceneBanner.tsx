import { sceneSvg, type SceneName } from '../scenes/illustrations';

/** The illustration at the top of a page, shown whole at its 1200 x 320 shape. */
export default function SceneBanner({ scene }: { scene: SceneName }) {
  return (
    <div className="scene-wrap" aria-hidden="true">
      <div className="scene" dangerouslySetInnerHTML={{ __html: sceneSvg(scene) }} />
    </div>
  );
}
