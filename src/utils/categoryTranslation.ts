export function translateCategory(category: string): string {
  const mapping: Record<string, string> = {
    General: 'households:wasteTypeGeneral',
    Packaging: 'households:wasteTypePackaging',
    Textile: 'households:wasteTypeTextile',
    Food: 'households:wasteTypeFood',
    Electronics: 'households:wasteTypeElectronics',
  }
  return mapping[category]
}
