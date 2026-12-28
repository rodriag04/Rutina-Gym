import { useEffect, useState } from 'preact/hooks';
import { RECETA } from '../data/recetas';
import { almacen } from '../lib/almacen';
import { fotosReceta } from '../lib/estado';
import { urlIlustracion } from './Plato';

const cache = new Map<string, string>();

export function useFoto(id?: string) {
  const [url, setUrl] = useState<string | undefined>(id ? cache.get(id) : undefined);
  useEffect(() => {
    if (!id) return setUrl(undefined);
    if (cache.has(id)) return setUrl(cache.get(id));
    let vivo = true;
    almacen.urlFoto(id).then((u) => {
      if (!u || !vivo) return;
      cache.set(id, u);
      setUrl(u);
    });
    return () => {
      vivo = false;
    };
  }, [id]);
  return url;
}

/** Foto propia (de la comida o de la receta) o la ilustración del plato. */
export function ImagenPlato({ receta, foto, alt }: { receta?: string; foto?: string; alt?: string }) {
  const propia = foto ?? (receta ? fotosReceta.value[receta] : undefined);
  const url = useFoto(propia);
  if (url) return <img src={url} alt={alt ?? ''} style="width:100%;height:100%;object-fit:cover;display:block" />;
  const r = receta ? RECETA[receta] : undefined;
  const src = r ? urlIlustracion(r.dibujo, r.fondo) : urlIlustracion('-', '#E8E4D8');
  return <img src={src} alt={alt ?? r?.titulo ?? ''} decoding="async" draggable={false} style="width:100%;height:100%;object-fit:cover;display:block" />;
}
