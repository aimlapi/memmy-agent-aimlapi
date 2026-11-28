import { describe, expect, it } from "vitest";
import { Config, ProvidersConfig } from "../../src/config/schema.js";
import { OpenAICompatProvider } from "../../src/providers/openai-compat-provider.js";
import { PROVIDERS, findByName } from "../../src/providers/registry.js";

describe("AI/ML API provider", () => {
  it("has an AI/ML API config field", () => {
    const config = new ProvidersConfig();

    expect(config.aimlapi).toBeDefined();
  });

  it("registers AI/ML API as an OpenAI-compatible gateway", () => {
    const specs = Object.fromEntries(PROVIDERS.map((spec) => [spec.name, spec]));

    expect(specs.aimlapi).toBeDefined();
    expect(specs.aimlapi.backend).toBe("openai_compat");
    expect(specs.aimlapi.envKey).toBe("AIMLAPI_API_KEY");
    expect(specs.aimlapi.displayName).toBe("AI/ML API");
    expect(specs.aimlapi.isGateway).toBe(true);
    expect(specs.aimlapi.detectByBaseKeyword).toBe("aimlapi");
    expect(specs.aimlapi.defaultApiBase).toBe("https://api.aimlapi.com/v1");
    expect(specs.aimlapi.stripModelPrefix).toBe(false);
  });

  it("is listed after the existing gateways so auto-detection order for them is unchanged", () => {
    const names = PROVIDERS.map((spec) => spec.name);

    for (const existing of ["openrouter", "huggingface", "aihubmix", "siliconflow", "novita"]) {
      expect(names.indexOf(existing)).toBeLessThan(names.indexOf("aimlapi"));
    }
  });

  it("uses the default API base when AI/ML API is forced", () => {
    const config = Config.fromObject({
      providers: { aimlapi: { apiKey: "aimlapi-key" } },
      agents: { defaults: { model: "openai/gpt-4o-mini", provider: "aimlapi" } },
    });

    expect(config.getProviderName("openai/gpt-4o-mini")).toBe("aimlapi");
    expect(config.getApiKey("openai/gpt-4o-mini")).toBe("aimlapi-key");
    expect(config.getApiBase("openai/gpt-4o-mini")).toBe("https://api.aimlapi.com/v1");
  });

  it("routes models through AI/ML API when it is the only configured key", () => {
    const config = Config.fromObject({
      providers: { aimlapi: { apiKey: "aimlapi-key" } },
      agents: { defaults: { model: "openai/gpt-4o-mini" } },
    });

    expect(config.getProviderName("openai/gpt-4o-mini")).toBe("aimlapi");
    expect(config.getApiBase("openai/gpt-4o-mini")).toBe("https://api.aimlapi.com/v1");
  });

  it("does not take over when another provider key is already configured", () => {
    expect(findByName("aimlapi")).not.toBeNull();
    const config = Config.fromObject({
      providers: { openrouter: { apiKey: "sk-or-key" }, aimlapi: { apiKey: "aimlapi-key" } },
      agents: { defaults: { model: "openai/gpt-4o-mini" } },
    });

    expect(config.getProviderName("openai/gpt-4o-mini")).toBe("openrouter");
  });

  it("keeps the vendor-prefixed model id in OpenAI-compatible kwargs", () => {
    const spec = findByName("aimlapi");
    expect(spec?.defaultApiBase).toBe("https://api.aimlapi.com/v1");
    const provider = new OpenAICompatProvider("aimlapi-key", null, "openai/gpt-4o-mini", spec);

    const kwargs = provider.buildKwargs({
      messages: [{ role: "user", content: "hi" }],
      tools: null,
      model: "openai/gpt-4o-mini",
      maxTokens: 256,
      temperature: 0.7,
      reasoningEffort: null,
      toolChoice: null,
    });

    expect(kwargs.model).toBe("openai/gpt-4o-mini");
    expect(kwargs.max_tokens).toBe(256);
  });
});
