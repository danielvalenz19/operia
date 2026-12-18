import {chromium} from '@playwright/test'
import {randomUUID} from 'node:crypto'
import fs from 'node:fs'
const browser=await chromium.launch(), page=await browser.newPage({viewport:{width:1320,height:900},deviceScaleFactor:2,locale:'es-GT',timezoneId:'America/Guatemala'})
page.setDefaultTimeout(6500)
const base='http://localhost:3086', tag=randomUUID().slice(0,6), btn=(name,e=page)=>e.getByRole('button',{name,exact:true}).first(),click=async name=>btn(name).click(), d=page.locator('dialog[open]').last(), field=(s,o=d)=>o.getByLabel(s).first(), fill=async(obj,e=d)=>{for(let [k,v] of Object.entries(obj)) await field(k,e).fill(v)}, wait=t=>page.waitForTimeout(t), esc=async()=>{await page.keyboard.press('Escape');await wait(140)}, open=async s=>{await click(s);await d.waitFor()},save=async()=>{await btn('Guardar',d).click();await d.waitFor({state:'hidden'});await wait(180)}, nav=async name=>{await btn(name,page.locator('.module-nav')).click();await wait(320);await page.evaluate(()=>scrollTo(0,0))}, text=s=>page.getByText(s,{exact:true}).first()
const frames={},antigua=JSON.parse(fs.readFileSync('../package.json')).name
async function shot(id,loc){
 if(loc) await loc.scrollIntoViewIfNeeded()
 await wait(240);await page.evaluate(()=>document.fonts.ready)
 const contents=await page.locator('body').innerText()
 if(contents.toLowerCase().includes(antigua)) throw Error('Revisar marca en '+id)
 const box=loc?await loc.boundingBox():null
 frames[id]={box,contents}
 fs.writeFileSync('trabajo/frames.json',JSON.stringify(frames,null,2))
 await page.screenshot({path:'recursos/pantallas/'+id+'.png',animations:'disabled',caret:'hide'})
 console.log(id)
}
const future=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10)
try{
await page.goto(base);await shot('acceso',btn('Creá una cuenta'));await click('Creá una cuenta')
await page.getByRole('textbox',{name:'Nombre',exact:true}).fill('Ana Rivera')
await fill({'Correo electrónico':'ana.'+tag+'@example.test','Contraseña':randomUUID()},page)
await click('Crear cuenta')
await fill({'Nombre comercial':'Botica Laurel','Identificador del espacio':'laurel-'+tag},page)
await shot('empresa',btn('Crear empresa'));await click('Crear empresa')
await nav('Preparar empresa');await shot('preparar')
await nav('Configuración');await shot('ajustes',btn('Agregar sucursal'));await open('Agregar sucursal');await fill({'Nombre de la sucursal':'Jardines'});await shot('sucursal',btn('Guardar',d));await save()
await shot('equipo',btn('Invitar a caja'));await open('Invitar a caja');await d.locator('input').first().fill('caja@example.test');await shot('invitar',d);await esc()
await nav('Catálogo');await shot('alta',btn('Nuevo producto'))
await open('Nuevo producto');await fill({'Nombre del producto':'Venda elástica','SKU':'VEN-40','Categoría':'Curación','Precio por unidad':'40.00','Stock mínimo':'4'});await shot('producto',d);await save()
await open('Importar catálogo')
await field('Archivo de catálogo').setInputFiles({name:'laurel.csv',mimeType:'text/csv',buffer:Buffer.from('SKU,Nombre,Precio (Q),Stock inicial,Lote inicial,Vencimiento inicial,Costo inicial (Q)\nBOT-60,Botiquín de viaje,60.00,8,B-208,'+future(350)+',35.00')})
await btn('Ver vista previa',d).click();await shot('importar',btn('Confirmar importación',d));await btn('Confirmar importación',d).click();await d.waitFor({state:'hidden'})
await shot('catalogo',text('Botiquín de viaje'))
await nav('Caja');await shot('caja',btn('Abrir caja'));await open('Abrir caja');await fill({'Fondo inicial':'100.00'});await shot('apertura',d);await save();await shot('abierta',text('Caja abierta'))
await nav('Compras');await open('Agregar proveedor');await fill({'Nombre del proveedor':'Suministros del Valle','Condiciones comerciales':'Entrega en mostrador'});await shot('proveedor',d);await save()
await shot('compras',btn('Recibir compra'))
for(let order of [true,false]){
 await open(order?'Nueva orden':'Recibir compra')
 await field('Proveedor').selectOption({label:'Suministros del Valle'})
 await fill({[order?'No. de orden':'No. de documento']:order?'OC-120':'FC-562','Buscar por nombre':'VEN-40'})
 await field('Producto del catálogo').selectOption({label:'Venda elástica · VEN-40'})
 await fill({[order?'Unidades pedidas':'Unidades recibidas']:'12','Costo por unidad':'24.00'})
 if(order){await shot('orden',d);await esc()}else{await fill({'Código de lote':'LV-120','Vencimiento':future(24)});await shot('recibir',d);await save()}
}
await shot('recibida',text('Devolver al proveedor'))
await nav('Inventario');const lot=btn('Ver lote LV-120 de Venda elástica')
await shot('lotes',lot);await lot.click();await shot('detalle',btn('Ajustar conteo'));await open('Ajustar conteo');await shot('cuarentena',d);await esc();if(!await d.count())await lot.click();await open('Despachar traslado');await fill({'Unidades a trasladar':'3','Motivo del traslado':'Reposición de Jardines'});await shot('traslado',d);await esc();if(await d.count())await esc()
await nav('Cuentas por cobrar');await open('Nuevo cliente');await fill({'Nombre':'Clínica Roble','Límite de crédito':'300.00'});await shot('cliente',d);await save()
for(let credit of [false,true]){
 await nav('Punto de venta')
 const name=credit?'Botiquín de viaje':'Venda elástica'
 await shot(credit?'pos2':'pos',btn('Agregar '+name));await click('Agregar '+name)
 if(credit){
 await field('Forma de pago',page).selectOption('credit')
 await page.locator('.credit-sale-fields select').selectOption({index:1})
 }else{
 await shot('carrito',field('Forma de pago',page));await field('Forma de pago',page).selectOption('split');await shot('mixto',field('Forma de pago',page));await field('Forma de pago',page).selectOption('cash')
 await field('Efectivo recibido',page).fill('50.00')
 }
 await shot(credit?'credito':'efectivo',btn('Confirmar venta'));await click('Confirmar venta');await shot(credit?'ticket2':'ticket',d);await click('Cerrar ticket')
 if(!credit)await nav('Inventario')
}
await nav('Cuentas por cobrar');await shot('cartera',btn('Ver estado'));await click('Ver estado');await fill({'Abono (Q)':'20.00'});await shot('abono',btn('Registrar abono',d));await click('Registrar abono');await wait(350);await shot('saldo',d.locator('.credit-statement-total'));await esc()
await nav('Gastos');await open('Registrar gasto');await fill({'Categoría':'Mensajería','Descripción':'Entrega local','Importe (Q)':'10.00'});await shot('gasto',d);await save();await shot('gastos',text('Entrega local'))
await nav('Kardex');await shot('kardex');await nav('Inventario');await shot('actual',lot)
await nav('Caja');await shot('movimientos',btn('Cerrar caja'));await open('Cerrar caja');await fill({'Efectivo contado':'150.00'});await shot('arqueo',d);await save();await shot('cierre',text('Caja cerrada'))
await nav('Inicio');await shot('inicio');await shot('margen',text('Margen bruto'));await shot('existencias',text('Ver existencias'))
await nav('Reportes');await shot('reportes',btn('Exportar Excel'))
await nav('Analytics');await shot('analytics');await shot('ranking',text('Ranking POS'));await shot('alertas',text('Alertas de operación'));await click('Ver programaciones');await shot('programar',text('Reportes programados'));await click('Nuevo panel');await page.getByRole('textbox',{name:'Nombre',exact:true}).fill('Seguimiento de ventas');await shot('panel',btn('Agregar widget'))
await nav('CRM');await open('Crear contacto');await fill({'Nombre del contacto':'Colegio Los Pinos'});await shot('contacto',d);await save()
await click('Ver perfil');await open('Registrar actividad');await field('Tipo').selectOption('TASK');await fill({'Asunto':'Confirmar entrega de botiquines'});await shot('tarea',d);await save()
await shot('perfil',text('Confirmar entrega de botiquines'));await open('Crear oportunidad');await fill({'Asunto':'Equipo de primeros auxilios'});await save();await click('Ver tablero');await shot('crm',text('Equipo de primeros auxilios'))
await nav('Cotizaciones');await open('Crear cotización');await d.getByRole('combobox',{name:'Cliente',exact:true}).selectOption({label:'Clínica Roble'})
await field('Oportunidad asociada').selectOption({label:'Equipo de primeros auxilios'});await field('Artículo 1').selectOption({label:'BOT-60 · Botiquín de viaje'});await fill({'Cantidad 1':'2','Válida hasta':future(7)});await shot('cotizar',d);await save()
await open('Emitir cotización');await save();await shot('emitida',btn('Registrar aceptación'));await open('Registrar aceptación');await fill({'Evidencia':'Llamada de confirmación de la clínica'});await shot('aceptar',d);await save();await shot('aceptada',btn('Registrar venta en efectivo'))
for(let [name,id] of [['Facturación FEL','fel'],['WhatsApp','whatsapp'],['Intelligence','ia'],['Asistente','asistente'],['Suscripción','plan'],['Integraciones','conexiones'],['Soporte','soporte'],['Actividad','actividad']]){if(await btn(name,page.locator('.module-nav')).count()){await nav(name);await shot(id)}}
await nav('ARM');await open('Guardar nueva versión');await fill({'Nombre':'Atención Laurel'});await field('Sucursal principal').check();await save();await open('Publicar o restaurar versión');await save();await shot('agente',btn('Probar en Playground'));await open('Probar en Playground');await field('Acción').selectOption('QUOTE');await fill({'Producto, SKU':'BOT-60','Cantidad':'2'});await shot('prueba',d);await save();await shot('arm',page.getByText(/2 unidades · Q/).first())
await nav('Configuración');await open('Habilitar Gasolineras');await save();await nav('Gasolineras');await open('Activar Gasolineras');await save();await open('Cambiar precio');await fill({'Precio por galón':'32.00'});await shot('precio',d);await save();await shot('estacion',text('Precios vigentes'));await open('Registrar despacho');await fill({'Galones':'10'});await shot('galones',d);await esc()
await btn('Cerrar Regular',page.getByRole('region',{name:'Conciliación física'})).click();await shot('lecturas',d);await esc()
await nav('Inicio');await page.keyboard.press('Control+k');await wait(250);if(await d.count())await shot('buscar',d);await esc()
await page.setViewportSize({width:390,height:844});await navMobile()
async function navMobile(){await page.getByRole('combobox',{name:'Módulo'}).click();await page.getByRole('option',{name:'Inventario',exact:true}).click();await wait(450);await shot('movil')}
await page.setViewportSize({width:1320,height:900});await page.goto(base+'/comercial#demo');await wait(500);await shot('demo');for(const [id,re] of [['inicio',/Margen bruto\s+Q\s*41.00/],['cierre',/Diferencia Q\s*0.00/],['saldo',/Saldo pendiente\s+Q\s*40.00/],['arm',/2 unidades · Q\s*120.00/]])if(!re.test(frames[id].contents))throw Error(id);fs.writeFileSync('recursos/focos.json',JSON.stringify(Object.fromEntries(Object.entries(frames).map(([n,f])=>[n,f.box?Object.values(f.box).map(Math.round):null])),null,1))
} catch(e){console.log((await page.locator('body').innerText()).slice(-1150));throw e}finally{await browser.close()}
