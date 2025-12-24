
import { GoogleGenAI, Type } from "@google/genai";
import { ComparisonResponse, Product } from "../types";

export const compareMarketPrices = async (
  products: Product[], 
  location?: { lat?: number; lng?: number; text?: string }
): Promise<ComparisonResponse> => {
  // Fix: Instantiate GoogleGenAI within the function as per best practices.
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const productListStr = products.map(p => `${p.quantity}x ${p.name}`).join(", ");
  
  let locationContext = "";
  if (location?.lat && location?.lng) {
    locationContext = `Minha localização exata é latitude ${location.lat}, longitude ${location.lng}. Pesquise mercados e ofertas de encartes NESTE BAIRRO/CIDADE específica.`;
  } else if (location?.text) {
    locationContext = `O usuário informou a localização: "${location.text}". Pesquise apenas mercados que operam e entregam NESTA região.`;
  } else {
    locationContext = "Pesquise nos maiores mercados de rede nacional no Brasil.";
  }

  const prompt = `
    Aja como um assistente especialista em economia doméstica no Brasil.
    Dada a seguinte lista de compras: ${productListStr}.
    Contexto de localização: ${locationContext}
    
    INSTRUÇÕES CRÍTICAS:
    1. Use a ferramenta de busca do Google para encontrar os preços REAIS e ATUAIS desses itens em pelo menos 3 grandes redes de supermercados (ex: Carrefour, Pão de Açúcar, Assaí, extra, etc) que atendam a localização informada.
    2. Identifique os preços de 30 dias atrás para esses mesmos itens (estimativa baseada em inflação setorial se o preço exato não estiver disponível).
    
    Retorne estritamente um JSON com:
    - O total atual por mercado.
    - O total histórico (há 30 dias) por mercado.
    - A porcentagem de variação.
    - O mercado mais barato na região.
    - Um resumo justificando a escolha e citando o bairro/cidade se identificado.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            comparisons: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  productName: { type: Type.STRING },
                  prices: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        marketName: { type: Type.STRING },
                        itemPrice: { type: Type.NUMBER }
                      },
                      required: ["marketName", "itemPrice"]
                    }
                  }
                },
                required: ["productName", "prices"]
              }
            },
            totals: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  marketName: { type: Type.STRING },
                  total: { type: Type.NUMBER },
                  historicalTotal: { type: Type.NUMBER },
                  priceChangePercentage: { type: Type.NUMBER },
                  highlight: { type: Type.STRING }
                },
                required: ["marketName", "total", "historicalTotal", "priceChangePercentage", "highlight"]
              }
            },
            cheapestMarket: { type: Type.STRING },
            summary: { type: Type.STRING }
          },
          required: ["comparisons", "totals", "cheapestMarket", "summary"]
        },
      },
    });

    // Fix: Correctly accessing text property from GenerateContentResponse.
    const text = response.text;
    if (!text) throw new Error("Resposta vazia da IA");
    
    const result = JSON.parse(text) as ComparisonResponse;
    
    // Fix: Extract website URLs from groundingChunks to list them in the app as per guidelines.
    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    if (groundingChunks) {
      result.sources = groundingChunks
        .filter((chunk: any) => chunk.web)
        .map((chunk: any) => ({
          title: chunk.web.title,
          uri: chunk.web.uri
        }));
    }

    return result;
  } catch (error) {
    console.error("Erro ao comparar preços:", error);
    throw new Error("Não foi possível realizar a comparação regional agora.");
  }
};
