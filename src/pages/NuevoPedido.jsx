import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../services/api'
import * as pdfjsLib from 'pdfjs-dist'

// Configurar el worker para pdfjs-dist
// Usar el worker desde node_modules a través de Vite (versión 5.x usa .mjs)
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString()

const NuevoPedido = () => {
  const [formData, setFormData] = useState({
    tipo_impresion: '',
    acabado: '',
    num_paginas: '',
    copias: '',
    observaciones: ''
  })
  const [archivos, setArchivos] = useState([])
  const [loading, setLoading] = useState(false)
  const [contandoPaginas, setContandoPaginas] = useState(false)
  const [error, setError] = useState('')
  const [paginasEditables, setPaginasEditables] = useState(false) // Controla si el campo puede editarse manualmente
  const [precios, setPrecios] = useState({
    simple_faz: 50,
    doble_faz: 80,
    doble_faz_2pag: 100,
    anillado: 2500
  })
  const navigate = useNavigate()

  // Cargar precios desde la API
  useEffect(() => {
    const cargarPrecios = async () => {
      try {
        const { data } = await api.get('/precios')
        const preciosMap = {}
        data.forEach(p => {
          preciosMap[p.tipo] = parseFloat(p.precio)
        })
        setPrecios(preciosMap)
      } catch (error) {
        console.error('Error al cargar precios, usando valores por defecto:', error)
        // Mantener valores por defecto si hay error
      }
    }
    cargarPrecios()
  }, [])

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    })
  }

  // Función para contar páginas de un PDF con timeout y mejor manejo de errores
  const contarPaginasPDF = async (file) => {
    return new Promise((resolve, reject) => {
      // Solo procesar archivos PDF
      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        // Si no es PDF, retornar 0 páginas (para archivos .doc, .docx)
        resolve(0)
        return
      }

      // Timeout de 30 segundos para evitar que se cuelgue
      const timeout = setTimeout(() => {
        reject(new Error('Timeout: El archivo PDF tardó demasiado en procesarse'))
      }, 30000)

      const reader = new FileReader()
      reader.onload = async (e) => {
        try {
          clearTimeout(timeout)
          const typedArray = new Uint8Array(e.target.result)
          
          // Intentar cargar el PDF con opciones adicionales para manejar PDFs problemáticos
          const loadingTask = pdfjsLib.getDocument({ 
            data: typedArray,
            // Opciones adicionales para manejar PDFs corruptos o con problemas
            stopAtErrors: false,
            maxImageSize: 1024 * 1024, // 1MB máximo por imagen
            verbosity: 0 // Reducir logs
          })
          
          const pdf = await loadingTask.promise
          resolve(pdf.numPages)
        } catch (error) {
          clearTimeout(timeout)
          console.error('Error al leer PDF:', error)
          // Proporcionar un mensaje de error más descriptivo
          const errorMessage = error.message || 'Error desconocido al procesar el PDF'
          reject(new Error(`No se pudo procesar el PDF: ${errorMessage}. El archivo puede estar corrupto o tener un formato no soportado.`))
        }
      }
      reader.onerror = (error) => {
        clearTimeout(timeout)
        reject(new Error('Error al leer el archivo. Por favor, verifica que el archivo no esté corrupto.'))
      }
      reader.readAsArrayBuffer(file)
    })
  }

  const handleFileChange = async (e) => {
    const archivosSeleccionados = Array.from(e.target.files)
    setArchivos(archivosSeleccionados)
    setError('')

    // Contar páginas automáticamente
    if (archivosSeleccionados.length > 0) {
      setContandoPaginas(true)
      try {
        let totalPaginas = 0
        const errores = []

        for (const archivo of archivosSeleccionados) {
          try {
            const paginas = await contarPaginasPDF(archivo)
            totalPaginas += paginas
          } catch (error) {
            console.error(`Error al contar páginas de ${archivo.name}:`, error)
            errores.push(archivo.name)
          }
        }

        if (totalPaginas > 0) {
          setFormData(prev => ({
            ...prev,
            num_paginas: totalPaginas.toString()
          }))
          setPaginasEditables(false) // Mantener solo lectura cuando funciona automáticamente
          // Si hubo errores pero al menos algunos archivos se procesaron, mostrar advertencia
          if (errores.length > 0) {
            setError(`Advertencia: No se pudieron contar las páginas de algunos archivos: ${errores.join(', ')}. Se contaron ${totalPaginas} páginas de los archivos procesados correctamente. Puedes ajustar el número de páginas manualmente si es necesario.`)
            setPaginasEditables(true) // Permitir edición si hay errores parciales
          }
        } else if (errores.length > 0) {
          // Si todos los archivos fallaron, permitir entrada manual
          setError(`No se pudieron contar las páginas automáticamente de los archivos: ${errores.join(', ')}. Por favor, ingresa el número de páginas manualmente en el campo correspondiente.`)
          // Habilitar el campo para entrada manual
          setFormData(prev => ({
            ...prev,
            num_paginas: ''
          }))
          setPaginasEditables(true) // Permitir edición cuando falla completamente
        } else {
          setError('Los archivos seleccionados no son PDFs. Solo se pueden procesar archivos PDF.')
          setPaginasEditables(false)
        }
      } catch (error) {
        console.error('Error al procesar archivos:', error)
        setError('Error al contar las páginas. Por favor, intenta con otros archivos o contacta al administrador.')
      } finally {
        setContandoPaginas(false)
      }
    } else {
      // Si no hay archivos, limpiar el número de páginas
      setFormData(prev => ({
        ...prev,
        num_paginas: ''
      }))
      setPaginasEditables(false) // Volver a solo lectura cuando no hay archivos
    }
  }

  const calcularPrecio = () => {
    const precioPorPagina = precios[formData.tipo_impresion] || 50
    const totalPaginas = parseInt(formData.num_paginas) || 0
    const copias = parseInt(formData.copias) || 1
    // El precio del anillado se multiplica por el número de archivos y por el número de copias
    // (cada copia de cada archivo necesita su propio anillado)
    const cantidadArchivos = archivos.length || 0
    const precioAnillado = formData.acabado === 'anillado' ? (precios.anillado || 2500) * cantidadArchivos * copias : 0

    return (precioPorPagina * totalPaginas * copias) + precioAnillado
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    // Validar que todos los campos estén completos
    if (archivos.length === 0) {
      setError('Debes subir al menos un archivo')
      setLoading(false)
      return
    }

    if (!formData.tipo_impresion) {
      setError('Debes seleccionar un tipo de impresión')
      setLoading(false)
      return
    }

    if (!formData.acabado) {
      setError('Debes seleccionar un acabado')
      setLoading(false)
      return
    }

    if (!formData.num_paginas || parseInt(formData.num_paginas) === 0) {
      setError('El número de páginas es obligatorio. Por favor, sube archivos PDF válidos.')
      setLoading(false)
      return
    }

    if (!formData.copias || parseInt(formData.copias) < 1) {
      setError('Debes especificar al menos 1 copia')
      setLoading(false)
      return
    }

    try {
      const formDataToSend = new FormData()
      
      archivos.forEach((archivo) => {
        formDataToSend.append('archivos', archivo)
      })

      formDataToSend.append('tipo_impresion', formData.tipo_impresion)
      formDataToSend.append('acabado', formData.acabado)
      formDataToSend.append('num_paginas', formData.num_paginas)
      formDataToSend.append('copias', formData.copias)
      formDataToSend.append('observaciones', formData.observaciones)

      const { data } = await api.post('/pedidos', formDataToSend, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      })

      navigate(`/pedido-confirmado?id=${data.id}`)
    } catch (error) {
      console.error('Error al crear pedido:', error)
      setError(error.response?.data?.mensaje || 'Error al crear el pedido')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto p-6 mt-16 md:mt-20 pb-24 md:pb-6">
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Nuevo Pedido</h1>

      {error && (
        <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 rounded mb-4">
          <p>{error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-lg p-6 space-y-6">
        <div>
          <label className="block text-gray-700 text-sm font-medium mb-2">
            Archivos
          </label>
          <input
            type="file"
            multiple
            onChange={handleFileChange}
            className="w-full p-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            accept=".pdf,.doc,.docx"
            required
          />
          {archivos.length > 0 && (
            <div className="mt-2 space-y-1">
              <p className="text-sm text-gray-600">
                {archivos.length} archivo(s) seleccionado(s)
              </p>
              {contandoPaginas && (
                <p className="text-sm text-blue-600 flex items-center">
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Contando páginas...
                </p>
              )}
            </div>
          )}
        </div>

        <div>
          <label className="block text-gray-700 text-sm font-medium mb-2">
            Tipo de Impresión
          </label>
          <select
            name="tipo_impresion"
            value={formData.tipo_impresion}
            onChange={handleChange}
            className="w-full p-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            required
          >
            <option value="">Seleccione un tipo de impresión</option>
            <option value="simple_faz">Simple faz</option>
            <option value="doble_faz">Doble faz</option>
          </select>
        </div>

        <div>
          <label className="block text-gray-700 text-sm font-medium mb-2">
            Acabado
          </label>
          <select
            name="acabado"
            value={formData.acabado}
            onChange={handleChange}
            className="w-full p-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            required
          >
            <option value="">Seleccione un acabado</option>
            <option value="normal">Abrochado</option>
            <option value="anillado">Anillado</option>
          </select>
        </div>

        <div>
          <label className="block text-gray-700 text-sm font-medium mb-2">
            Número de Páginas
            {formData.num_paginas && !contandoPaginas && (
              <span className="ml-2 text-xs text-green-600 font-normal">
                (calculado automáticamente)
              </span>
            )}
            {contandoPaginas && (
              <span className="ml-2 text-xs text-blue-600 font-normal">
                (contando páginas...)
              </span>
            )}
          </label>
          <input
            type="number"
            name="num_paginas"
            value={formData.num_paginas}
            onChange={handleChange}
            readOnly={!paginasEditables && !contandoPaginas}
            className={`w-full p-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 ${
              !paginasEditables && !contandoPaginas ? 'bg-gray-50 cursor-not-allowed' : ''
            }`}
            min="1"
            required
            disabled={contandoPaginas}
            placeholder={
              archivos.length === 0 
                ? "Sube archivos para calcular automáticamente" 
                : paginasEditables 
                  ? "Ingresa el número de páginas manualmente" 
                  : "Se calculará automáticamente"
            }
          />
          {contandoPaginas && (
            <p className="text-xs text-gray-500 mt-1">
              Procesando archivos para contar páginas...
            </p>
          )}
        </div>

        <div>
          <label className="block text-gray-700 text-sm font-medium mb-2">
            Copias
          </label>
          <input
            type="number"
            name="copias"
            value={formData.copias}
            onChange={handleChange}
            className="w-full p-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            min="1"
            required
            placeholder="Ingrese la cantidad de copias"
          />
        </div>

        <div>
          <label className="block text-gray-700 text-sm font-medium mb-2">
            Observaciones
          </label>
          <textarea
            name="observaciones"
            value={formData.observaciones}
            onChange={handleChange}
            rows="4"
            className="w-full p-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            placeholder="Instrucciones especiales o comentarios..."
          />
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <div className="flex justify-between items-center">
            <span className="text-lg font-semibold text-gray-800">Total:</span>
            <span className="text-2xl font-bold text-blue-600">
              ${calcularPrecio().toFixed(2)}
            </span>
          </div>
        </div>

        <div className="pt-4">
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white py-4 px-4 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 font-semibold text-lg shadow-lg"
          >
            {loading ? 'Creando pedido...' : 'Crear Pedido'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default NuevoPedido

