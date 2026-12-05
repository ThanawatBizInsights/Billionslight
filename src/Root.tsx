import { Composition } from "remotion";
import { EpisodeComposition, calculateEpisodeMetadata, type EpisodeCompositionProps } from "./compositions/EpisodeComposition";
import foundationTest from "./episodes/foundation-test.episode.json";
import type { EpisodeInput } from "./schemas/episode";
import { EnergyFlowCableTest, EnergyFlowReference } from "./compositions/EnergyFlowReference";
import { BrandOutroLandscape, OUTRO_LANDSCAPE_DEFAULTS } from "./compositions/BrandOutroLandscape";
import { EpisodeCover, EP003_COVER, EP003_COVER_4x5, EP003_COVER_16x9 } from "./compositions/EpisodeCover";
import { SceneCover, EP004_COVER } from "./compositions/SceneCover";
import { YouTubeThumbnail, EP001_YT_THUMBNAIL, EP002_YT_THUMBNAIL } from "./compositions/YouTubeThumbnail";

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
    {/* Episode covers from real rendered frames (D8): 4:5 Instagram, 9:16 Reels/Shorts, 16:9 YouTube */}
    <Composition id="EpisodeCover4x5" component={EpisodeCover} defaultProps={EP003_COVER_4x5} durationInFrames={1} fps={30} width={1080} height={1350} />
    <Composition id="EpisodeCover9x16" component={EpisodeCover} defaultProps={EP003_COVER} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="EP001YouTubeThumbnail" component={YouTubeThumbnail} defaultProps={EP001_YT_THUMBNAIL} durationInFrames={1} fps={30} width={1920} height={1080} />
    <Composition id="EP002YouTubeThumbnail" component={YouTubeThumbnail} defaultProps={EP002_YT_THUMBNAIL} durationInFrames={1} fps={30} width={1920} height={1080} />
    <Composition id="EpisodeCover16x9" component={EpisodeCover} defaultProps={EP003_COVER_16x9} durationInFrames={1} fps={30} width={1920} height={1080} />
    <Composition id="SceneCover4x5" component={SceneCover} defaultProps={EP004_COVER} durationInFrames={1} fps={30} width={1080} height={1350} />
    <Composition id="SceneCover9x16" component={SceneCover} defaultProps={EP004_COVER} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="SceneCover16x9" component={SceneCover} defaultProps={EP004_COVER} durationInFrames={1} fps={30} width={1920} height={1080} />
    <Composition id="BrandOutroLandscape" component={BrandOutroLandscape} defaultProps={OUTRO_LANDSCAPE_DEFAULTS} durationInFrames={238} fps={30} width={1920} height={1080} />
    {/* Review tool: energy-flow visual standard reference sheet */}
    <Composition id="EnergyFlowReference" component={EnergyFlowReference} durationInFrames={150} fps={30} width={1080} height={1920} />
    <Composition id="EnergyFlowCableTest" component={EnergyFlowCableTest} durationInFrames={150} fps={30} width={1080} height={1920} />
  </>
);
