// modelList.tsx

export interface ModelOption {
  name: string;
  logo: string;
  modelId: string;
  provider: string;
  disabled?: boolean;
  disabledReason?: string;
}

export const modelOptions: ModelOption[] = [
  {
    name: "Claude Sonnet 5.5",
    logo: "logos/anthropic-logo.png",
    modelId: "us.anthropic.claude-sonnet-5-5",
    provider: "Anthropic"
  },
  {
    name: "Claude Opus 5.5",
    logo: "logos/anthropic-logo.png",
    modelId: "us.anthropic.claude-opus-5-5",
    provider: "Anthropic"
  },
  {
    name: "Claude Haiku 5.5",
    logo: "logos/anthropic-logo.png",
    modelId: "us.anthropic.claude-haiku-5-5",
    provider: "Anthropic"
  },
  {
    name: "DeepSeek V3.2",
    logo: "logos/deepseek-logo.png",
    modelId: "deepseek.v3.2",
    provider: "DeepSeek"
  },
  {
    name: "Nova 2 Lite",
    logo: "logos/amazon-logo.png",
    modelId: "us.amazon.nova-2-lite-v1:0",
    provider: "Amazon"
  },
  {
    name: "Nova Pro",
    logo: "logos/amazon-logo.png",
    modelId: "us.amazon.nova-pro-v1:0",
    provider: "Amazon"
  },
  // Add more models as needed
];
