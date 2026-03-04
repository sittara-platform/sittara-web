import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../../config/supabase.js';

const router = Router();

/**
 * GET /api/admin/menu
 * Obtiene todos los platillos del restaurante agrupados por categoría.
 */
router.get('/', async (req: Request, res: Response) => {
    try {
        const restaurantId = (req as any).user?.restaurantId;

        const { data, error } = await supabaseAdmin
            .from('menu_items')
            .select('*')
            .eq('restaurant_id', restaurantId)
            .order('category', { ascending: true })
            .order('sort_order', { ascending: true });

        if (error) throw error;

        // Agrupación reactiva por categoría para facilitar el consumo del frontend
        const menuByCategory = data?.reduce((acc: any, item) => {
            if (!acc[item.category]) acc[item.category] = [];
            acc[item.category].push(item);
            return acc;
        }, {});

        res.json({ success: true, data, grouped: menuByCategory });
    } catch (error) {
        console.error('Menu list error:', error);
        res.status(500).json({ success: false, error: 'Error al cargar el menú' });
    }
});

/**
 * POST /api/admin/menu
 * Agrega un nuevo platillo al catálogo del restaurante.
 */
router.post('/', async (req: Request, res: Response) => {
    try {
        const restaurantId = (req as any).user?.restaurantId;
        const {
            name, description, price, category,
            image_url, is_highlighted, is_vegetarian, is_vegan,
            is_gluten_free, is_spicy, spicy_level, is_new
        } = req.body;

        const { data, error } = await supabaseAdmin
            .from('menu_items')
            .insert({
                restaurant_id: restaurantId,
                name,
                description,
                price,
                category,
                image_url,
                is_highlighted: !!is_highlighted,
                is_vegetarian: !!is_vegetarian,
                is_vegan: !!is_vegan,
                is_gluten_free: !!is_gluten_free,
                is_spicy: !!is_spicy,
                spicy_level: Number(spicy_level) || 0,
                is_new: !!is_new,
                is_available: true
            })
            .select()
            .single();

        if (error) throw error;
        res.status(201).json({ success: true, data, message: 'Platillo agregado exitosamente' });
    } catch (error) {
        console.error('Create menu item error:', error);
        res.status(500).json({ success: false, error: 'Error al agregar platillo' });
    }
});

/**
 * PATCH /api/admin/menu/:id
 * Actualiza la información o disponibilidad de un platillo.
 */
router.patch('/:id', async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const restaurantId = (req as any).user?.restaurantId;
        const updates = req.body;

        const { data, error } = await supabaseAdmin
            .from('menu_items')
            .update({ ...updates, updated_at: new Date().toISOString() })
            .eq('id', id)
            .eq('restaurant_id', restaurantId)
            .select()
            .single();

        if (error) throw error;
        res.json({ success: true, data, message: 'Platillo actualizado correctamente' });
    } catch (error) {
        console.error('Update menu item error:', error);
        res.status(500).json({ success: false, error: 'Error al actualizar platillo' });
    }
});

/**
 * DELETE /api/admin/menu/:id
 * Elimina un platillo del menú.
 */
router.delete('/:id', async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const restaurantId = (req as any).user?.restaurantId;

        const { error } = await supabaseAdmin
            .from('menu_items')
            .delete()
            .eq('id', id)
            .eq('restaurant_id', restaurantId);

        if (error) throw error;
        res.json({ success: true, message: 'Platillo eliminado correctamente' });
    } catch (error) {
        console.error('Delete menu item error:', error);
        res.status(500).json({ success: false, error: 'Error al eliminar platillo' });
    }
});

/**
 * POST /api/admin/menu/import-file
 * Importa un menú desde un archivo (JSON, XML, SQL) u otro formato estructurado
 * utilizando Inteligencia Artificial (OpenAI o DeepSeek) para extraer los datos.
 */
router.post('/import-file', async (req: Request, res: Response) => {
    try {
        const restaurantId = (req as any).user?.restaurantId;
        const { fileContent, format } = req.body;

        if (!fileContent) {
            return res.status(400).json({ success: false, error: 'El contenido del archivo es requerido' });
        }

        const apiKey = process.env.OPENAI_API_KEY || process.env.DEEPSEEK_API_KEY;

        if (!apiKey || apiKey.includes('your_')) {
            return res.status(503).json({
                success: false,
                error: 'Servicio de IA no configurado. Asegúrate de colocar una clave válida en tu archivo .env.'
            });
        }

        const isDeepSeek = apiKey === process.env.DEEPSEEK_API_KEY;
        const apiUrl = isDeepSeek ? 'https://api.deepseek.com/chat/completions' : 'https://api.openai.com/v1/chat/completions';
        const aiModel = isDeepSeek ? 'deepseek-chat' : 'gpt-3.5-turbo';

        // Llamada al motor de LLM (usando formato estándar de Chat Completions)
        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: aiModel,
                messages: [
                    {
                        role: "system",
                        content: `Eres un experto parseador de datos de restaurantes. Tu tarea es leer el contenido crudo proporcionado por el usuario (puede ser JSON, XML, SQL o texto con formato) y extraer todos los platillos del menú.
Debes devolver ÚNICAMENTE un arreglo JSON válido (sin explicaciones, sin markdown, solo el JSON puro). 
El formato EXACTO de cada platillo dentro del arreglo debe ser:
{
  "name": "Nombre original del platillo",
  "description": "Descripción si existe, o string vacío",
  "price": Número (extrae el valor numérico, omite el símbolo de moneda. Si no hay, pon 0),
  "category": "Categoría inferida (ej. Bebidas, Postres, Entradas)"
}`
                    },
                    {
                        role: "user",
                        content: `Formato esperado original: ${format || 'Desconocido'}\n\nContenido crudo:\n${fileContent.substring(0, 15000)}`
                        // Limitamos a 15k caracteres para no exceder tokens por error
                    }
                ],
                temperature: 0.2
            })
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('AI API error:', response.status, errorText);

            let parsedError = errorText;
            try {
                const ei = JSON.parse(errorText);
                if (ei.error && ei.error.message) parsedError = ei.error.message;
            } catch (e) { }

            throw new Error(`Error de la IA (${response.status}): ${parsedError}`);
        }

        const jsonResp = await response.json() as any;
        const aiResponseText = jsonResp.choices?.[0]?.message?.content || '[]';

        // Limpiamos la respuesta en caso de que el modelo haya incluido bloques de markdown
        let cleanJson = aiResponseText.replace(/```json/g, '').replace(/```/g, '').trim();

        let parsedItems: any[] = [];
        try {
            parsedItems = JSON.parse(cleanJson);
        } catch (parseError) {
            console.error('Failed to parse AI output:', cleanJson);
            throw new Error('La IA devolvió un formato inválido. Intenta separar el archivo si es muy largo.');
        }

        if (!Array.isArray(parsedItems) || parsedItems.length === 0) {
            return res.status(400).json({ success: false, error: 'No se pudieron detectar platillos en el archivo.' });
        }

        // Mapeamos para la BD garantizando defaults
        const itemsToInsert = parsedItems.map(item => ({
            restaurant_id: restaurantId,
            name: item.name || 'Platillo sin nombre',
            description: item.description || '',
            price: Number(item.price) || 0,
            category: item.category || 'Otros',
            is_available: true,
            is_highlighted: false
        }));

        // Inserción en batch (bulk insert) a Supabase
        const { data: insertedData, error: insertError } = await supabaseAdmin
            .from('menu_items')
            .insert(itemsToInsert)
            .select();

        if (insertError) throw insertError;

        res.status(201).json({
            success: true,
            data: insertedData,
            message: `¡Se importaron ${itemsToInsert.length} platillos inteligentemente!`
        });

    } catch (error: any) {
        console.error('Import file error:', error);
        res.status(500).json({ success: false, error: error.message || 'Error interno al importar el archivo' });
    }
});

export default router;
