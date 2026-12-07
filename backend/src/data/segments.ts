// Segmentos de negócio atendidos. O slug é estável (URLs, seed e vínculo com os módulos de questionário).
export interface SegmentSeed {
  slug: string;
  name: string;
  description: string;
}

export const SEGMENTS: readonly SegmentSeed[] = [
  { slug: "comercio", name: "Comércio", description: "Lojas e comércios com venda de produtos." },
  { slug: "e-commerce", name: "E-commerce", description: "Vendas pela internet: loja virtual e marketplaces." },
  { slug: "salao-de-beleza", name: "Salão de beleza e estética", description: "Salões, barbearias, clínicas de estética e afins." },
  { slug: "restaurante", name: "Restaurante", description: "Restaurantes, lanchonetes, bares e delivery de comida." },
  { slug: "prestacao-de-servicos", name: "Prestação de serviços", description: "Empresas que vendem serviços: manutenção, consultoria, assistência técnica e afins." },
  { slug: "clinica", name: "Clínica", description: "Clínicas e consultórios (saúde, odontologia, terapias)." },
  { slug: "educacao", name: "Educação", description: "Escolas, cursos e instituições de ensino." },
  { slug: "outros", name: "Outros", description: "Negócios que não se encaixam nos segmentos acima: usam só o questionário universal." },
];
