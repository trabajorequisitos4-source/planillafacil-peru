"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase/client";

type Incidencia = {
  id_incidencia: string;
  nombre: string;
  fecha: string;
  tipo: string;
};

const MIME: Record<string,string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
};
const BUCKET = "sustentos-incidencias-demo";
const MAX_BYTES=5*1024*1024;

async function archivoValido(file:File){
  if(!MIME[file.type] || file.size<1 || file.size>MAX_BYTES)return false;
  const bytes=new Uint8Array(await file.slice(0,8).arrayBuffer());
  const isPDF=bytes.length>=5 && bytes[0]===37 && bytes[1]===80 &&
    bytes[2]===68 && bytes[3]===70 && bytes[4]===45;
  const isPNG=bytes.length>=8 && [137,80,78,71,13,10,26,10]
    .every((v,i)=>bytes[i]===v);
  const isJPEG=bytes.length>=3 && bytes[0]===255 && bytes[1]===216 && bytes[2]===255;
  return file.type==="application/pdf" ? isPDF :
    file.type==="image/png" ? isPNG : isJPEG;
}

export default function SubirSustento({
  idDemo,incidencias,
}:{idDemo:string;incidencias:Incidencia[]}) {
  const [incidencia,setIncidencia]=useState("");
  const [archivo,setArchivo]=useState<File|null>(null);
  const [descripcion,setDescripcion]=useState("");
  const [estado,setEstado]=useState("");
  const [subiendo,setSubiendo]=useState(false);
  const router=useRouter();

  async function guardar(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(subiendo)return;
    if(!incidencias.some(i=>i.id_incidencia===incidencia) ||
      !archivo || descripcion.length>500) {
      setEstado("Selecciona una incidencia pendiente y un archivo válido.");
      return;
    }
    setSubiendo(true);
    setEstado("Comprobando archivo...");
    try {
      if(!(await archivoValido(archivo))){
        setEstado("Solo PDF, JPG o PNG reales de hasta 5 MB.");
        return;
      }
      const supabase=createClient();
      const {data:{user},error:authError}=await supabase.auth.getUser();
      if(authError||!user){
        setEstado("La sesión expiró. Inicia sesión nuevamente.");
        return;
      }
      const ruta=`${idDemo}/${incidencia}/${crypto.randomUUID()}.${MIME[archivo.type]}`;
      setEstado("Subiendo documento privado...");
      const {error:uploadError}=await supabase.storage.from(BUCKET).upload(
        ruta,archivo,{
          cacheControl:"60",
          upsert:false,
          contentType:archivo.type,
        }
      );
      if(uploadError){
        setEstado("No se pudo subir el archivo: "+uploadError.message);
        return;
      }
      setEstado("Registrando el archivo en el expediente...");
      const nombre=archivo.name.slice(0,180);
      const {error:registroError}=await supabase.rpc("registrar_sustento_incidencia_demo",{
        p_id_incidencia:incidencia,
        p_ruta_storage:ruta,
        p_nombre_archivo:nombre,
        p_tipo_mime:archivo.type,
        p_tamano_bytes:archivo.size,
        p_descripcion:descripcion,
      });
      if(registroError){
        // Compensación best-effort: eliminar la subida huérfana.
        // La política de Storage solo permite borrar archivos no vinculados
        // de incidencias propias, pendientes y periodos abiertos.
        const {error:limpiezaError}=await supabase.storage
          .from(BUCKET).remove([ruta]);
        if(limpiezaError){
          setEstado(
            "El documento no se vinculó y no se pudo limpiar el objeto privado. "+
            "No subas información real; reporta el código "+registroError.code+
            " para que administración lo revise."
          );
        }else{
          setEstado(
            "El documento no se vinculó y la subida temporal se eliminó. "+
            "Revisa la incidencia y vuelve a intentarlo con un archivo de prueba."
          );
        }
        return;
      }
      setEstado("Documento registrado en el expediente.");
      setArchivo(null);
      setDescripcion("");
      setIncidencia("");
      const input=document.getElementById("archivo-sustento") as HTMLInputElement|null;
      if(input)input.value="";
      router.refresh();
    }catch{
      setEstado("Ocurrió un error inesperado al adjuntar el documento.");
    }finally{
      setSubiendo(false);
    }
  }

  return <form onSubmit={guardar} className="mt-5 grid gap-4">
    <label className="flex flex-col gap-2 text-sm font-medium">
      Incidencia pendiente
      <select value={incidencia} onChange={e=>setIncidencia(e.target.value)}
        required className="rounded-lg border p-3">
        <option value="">Selecciona una incidencia</option>
        {incidencias.map(i=><option key={i.id_incidencia} value={i.id_incidencia}>
          {i.fecha} · {i.nombre} · {i.tipo}
        </option>)}
      </select>
    </label>
    <label className="flex flex-col gap-2 text-sm font-medium">
      Archivo privado (PDF, JPG o PNG, máximo 5 MB)
      <input id="archivo-sustento" type="file" required
        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        onChange={e=>setArchivo(e.target.files?.[0]??null)}
        className="rounded-lg border p-3"/>
    </label>
    <label className="flex flex-col gap-2 text-sm font-medium">
      Descripción o motivo (máximo 500 caracteres)
      <textarea value={descripcion} onChange={e=>setDescripcion(e.target.value)}
        maxLength={500} rows={3} className="rounded-lg border p-3"/>
    </label>
    <button disabled={subiendo || incidencias.length===0}
      className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white disabled:opacity-50">
      {subiendo?"Subiendo archivo...":"Adjuntar documento"}
    </button>
    {estado&&<p role="status" className="rounded-lg bg-slate-100 p-3 text-sm">{estado}</p>}
  </form>;
}
