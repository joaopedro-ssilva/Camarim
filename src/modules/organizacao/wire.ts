import { paraData, type Serializado } from '@/lib/wire'
import type { EquipeVisivel } from './types'

export type EquipeSerializada = Serializado<EquipeVisivel>

export function reidratarEquipe(bruta: EquipeSerializada): EquipeVisivel {
  return {
    membros: bruta.membros.map((membro) => ({ ...membro, desde: paraData(membro.desde) })),
    convites: bruta.convites.map((convite) => ({
      ...convite,
      expiraEm: paraData(convite.expiraEm),
    })),
  }
}
