import { describe, expect, it } from "vitest";
import {
  buildSpotifyRecommendation,
  selectSpotifyMood,
} from "./spotify-music";

describe("spotify-music", () => {
  it("selects sci-fi mood for space/terraforming games", () => {
    const mood = selectSpotifyMood({
      name: "Terraforming Mars",
      chineseName: "火星改造",
      complexity: 3.3,
    });
    expect(mood.id).toBe("scifi-cosmos");
  });

  it("selects fantasy mood for adventure/fantasy games", () => {
    const mood = selectSpotifyMood({
      name: "Gloomhaven",
      mechanics: ["合作"],
      complexity: 3.9,
    });
    expect(mood.id).toBe("fantasy-adventure");
  });

  it("selects grand-strategy mood for heavy complexity >= 3.6", () => {
    const mood = selectSpotifyMood({
      name: "Lisboa",
      chineseName: "里斯本",
      complexity: 4.5,
    });
    expect(mood.id).toBe("grand-strategy");
  });

  it("selects cozy-tavern mood for light games <= 2.3", () => {
    const mood = selectSpotifyMood({
      name: "Azul",
      chineseName: "花磚物語",
      complexity: 1.8,
    });
    expect(mood.id).toBe("cozy-tavern");
  });

  it("defaults to medieval-euro focus mood for mid-weight euros", () => {
    const mood = selectSpotifyMood({
      name: "Nusfjord",
      chineseName: "努斯峽灣",
      complexity: 2.8,
    });
    expect(mood.id).toBe("medieval-euro");
  });

  it("builds valid open.spotify.com playlist, embed, and encoded search URLs", () => {
    const rec = buildSpotifyRecommendation({
      name: "Brass: Birmingham",
      chineseName: "伯明翰",
      complexity: 3.9,
    });
    expect(rec.playlistUrl).toMatch(/^https:\/\/open\.spotify\.com\/playlist\/[A-Za-z0-9]+$/);
    expect(rec.embedUrl).toContain("https://open.spotify.com/embed/playlist/");
    expect(rec.searchUrl).toBe(
      "https://open.spotify.com/search/Brass%3A%20Birmingham%20board%20game%20soundtrack"
    );
    expect(rec.searchLabel).toBe("搜尋《伯明翰》配樂");
  });
});
