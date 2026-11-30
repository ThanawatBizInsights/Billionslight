import { Composition } from "remotion";
import { EpisodeComposition, calculateEpisodeMetadata, type EpisodeCompositionProps } from "./compositions/EpisodeComposition";
import foundationTest from "./episodes/foundation-test.episode.json";
import type { EpisodeInput } from "./schemas/episode";
import { EnergyFlowCableTest, EnergyFlowReference } from "./compositions/EnergyFlowReference";
import { BrandOutroLandscape, OUTRO_LANDSCAPE_DEFAULTS } from "./compositions/BrandOutroLandscape";

/**
 * Compositions registered here are thin wrappers: an episode JSON + quality.
 * Rendering any episode only needs its data — see scripts/render.mjs.
 */
export const RemotionRoot = () => (
  <>
    <Composition
      id="FoundationTest"
      component={EpisodeComposition}
      calculateMetadata={calculateEpisodeMetadata}
      defaultProps={{ episode: foundationTest as unknown as EpisodeInput, quality: "preview" } satisfies EpisodeCompositionProps}
      durationInFrames={150}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="Episode"
      component={EpisodeComposition}
      calculateMetadata={calculateEpisodeMetadata}
      defaultProps={{ episode: foundationTest as unknown as EpisodeInput, quality: "preview" } satisfies EpisodeCompositionProps}
      durationInFrames={150}
      fps={30}
      width={1080}
      height={1920}
    />
    {/* Owner's branded outro recomposed natively for 16:9 (audio added by scripts/edit/append-outro.mjs) */}
    <Composition id="BrandOutroLandscape" component={BrandOutroLandscape} defaultProps={OUTRO_LANDSCAPE_DEFAULTS} durationInFrames={238} fps={30} width={1920} height={1080} />
    {/* Review tool: energy-flow visual standard reference sheet */}
    <Composition id="EnergyFlowReference" component={EnergyFlowReference} durationInFrames={150} fps={30} width={1080} height={1920} />
    <Composition id="EnergyFlowCableTest" component={EnergyFlowCableTest} durationInFrames={150} fps={30} width={1080} height={1920} />
  </>
);
