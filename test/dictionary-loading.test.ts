import { expect, it, vi } from "vitest";
import { createConverter } from "../src/converter.js";
import { dictLoaders } from "../src/dict/index.js";

it("rejects an incomplete dictionary set and retries the same direction after recovery", async () => {
  const options = { from: "t", to: "cn" } as const;
  const load = dictLoaders.TSCharacters;
  try {
    delete dictLoaders.TSCharacters;
    await expect(createConverter(options, [])).rejects.toThrow(/TSCharacters/);
  } finally {
    dictLoaders.TSCharacters = load;
  }
  const convert = await createConverter(options, []);
  expect(convert("漢語")).toBe("汉语");
});

it("loads each shared dictionary once and starts the later steps before the first file resolves", async () => {
  const original = dictLoaders.STCharacters;
  let resume!: () => void;
  const pending = new Promise<void>((resolve) => { resume = resolve; });
  vi.spyOn(dictLoaders, "STCharacters").mockImplementation(async () => { await pending; return original(); });
  const segment = vi.spyOn(dictLoaders, "STPhrases");
  const region = vi.spyOn(dictLoaders, "TWVariants");
  const phrases = vi.spyOn(dictLoaders, "CNTWPhrases");
  const building = createConverter({ from: "cn", to: "twp" }, []);
  try {
    expect(region).toHaveBeenCalledOnce();
    expect(phrases).toHaveBeenCalledOnce();
    resume();
    expect((await building)("头发")).toBe("頭髮");
    expect(segment).toHaveBeenCalledOnce();
  } finally {
    resume();
    vi.restoreAllMocks();
  }
});
