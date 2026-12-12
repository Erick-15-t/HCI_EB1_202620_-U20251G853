const campo = id => document.getElementById(id);
const vistas = {
    estaciones: ["01  /  TRANSPORTISTAS", "Encuentra tu próxima parada", "Compara precios y disponibilidad antes de continuar tu viaje."],
    solicitud: ["02  /  COMPRAS EMPRESARIALES", "Planifica tu abastecimiento", "Revisa los requisitos, el costo total y el plazo antes de confirmar."],
    pedidos: ["03  /  OPERACIONES LOGÍSTICAS", "Sigue tus entregas", "Identifica cambios de horario y organiza la recepción de tus pedidos."]
};
let vista, sugerencia, opciones;
const fila = (nombre, valor) => '<div class="fila"><span>' + nombre + '</span><b>' + valor + '</b></div>';
const dinero = valor => "S/ " + valor.toLocaleString("es-PE", {minimumFractionDigits: 2, maximumFractionDigits: 2});
const panel = campo("detalle");

function navegar() {
    const pagina = location.hash.slice(1);
    vista = Object.hasOwn(vistas, pagina) ? pagina : "estaciones";
    document.querySelectorAll("section").forEach(seccion => seccion.hidden = seccion.id !== vista);
    document.querySelectorAll("nav a").forEach(enlace => {
        enlace.removeAttribute("aria-current");
        if (enlace.hash === "#" + vista) enlace.setAttribute("aria-current", "page");
    });
    campo("perfil").textContent = vistas[vista][0];
    document.querySelector("h1").textContent = vistas[vista][1];
    campo("bajada").textContent = vistas[vista][2];

    actualizar();
    document.querySelector("h1").focus({preventScroll: true});
    window.scrollTo(0, 0);
}

function actualizar() {
    if (vista === "estaciones") estaciones();
    if (vista === "solicitud") cotizar();
    if (vista === "pedidos") pedidos();
}

function tarjeta(lista, titulo, dato, descripcion, estado, activa, accion) {
    const boton = document.createElement("button");
    boton.className = "item";
    boton.setAttribute("aria-pressed", activa);
    boton.innerHTML = "<b>" + (activa ? "✓ " : "") + titulo + "</b><b>" + dato +
        "</b><span>" + descripcion + "</span><span>" + estado + "</span>";
    const posicion = lista.children.length;
    boton.onclick = () => {
        accion();
        lista.children[posicion]?.focus({preventScroll: true});
    };
    lista.append(boton);
}

// El ejemplo usa distancias y precios de referencia, sin solicitar GPS.
let elegida = 0;
function estaciones() {
    const norte = campo("ruta").selectedIndex;
    const regular = campo("producto").selectedIndex;
    const nombres = norte ? ["Las Dunas", "El Molino", "Bahía Norte"] : ["Los Álamos", "Costa Sur", "El Mirador"];
    const datos = nombres.map((nombre, i) => ({
        nombre,
        km: [3, 8, 14][i] + norte * 2,
        precio: [15.90, 15.40, 15.70][i] + regular * 0.8 + norte * 0.2,
        disponible: i !== (regular ? 1 : 2)
    }));
    const disponibles = datos.filter(d => d.disponible);
    if (campo("stock").checked && !datos[elegida].disponible) elegida = 0;
    const lista = campo("resultados");
    lista.replaceChildren();
    datos.forEach((d, i) => {
        if (campo("stock").checked && !d.disponible) return;
        tarjeta(lista, d.nombre, dinero(d.precio) + " / gal", "A " + d.km + " km · " + campo("producto").value,
            d.disponible ? "Disponible" : "Sin existencias", i === elegida, () => {
                elegida = i;
                estaciones();
            });
    });
    campo("cantidad").textContent = lista.children.length + " estaciones · 08:30";
    const d = datos[elegida];
    panel.innerHTML = "<h2>" + d.nombre + "</h2><span class='" + (d.disponible ? "estado'>Disponible" : "alerta'>Sin existencias") +
        "</span>" + fila("Ruta", campo("ruta").value) + fila("Distancia", d.km + " km") +
        fila("Precio por galón", dinero(d.precio)) + fila("Reporte de ejemplo", "08:30");
    const economica = disponibles.slice().sort((a,b) => a.precio - b.precio)[0];
    const cercana = disponibles[0];
    recomendar([
        ["Menor precio", economica.nombre + " cuesta menos", "Ahorras " + dinero(cercana.precio - economica.precio) +
            " por galón frente a " + cercana.nombre + ", pero recorres " + (economica.km - cercana.km) + " km más.", () => seleccionar(economica)],
        ["Menor distancia", cercana.nombre + " queda más cerca", "Es la primera estación con existencias, a " + cercana.km + " km. El galón cuesta " +
            dinero(cercana.precio) + ".", () => seleccionar(cercana)]
    ]);
    function seleccionar(estacion) {
        elegida = datos.indexOf(estacion);
        estaciones();
        return "Seleccionaste " + estacion.nombre + ".";
    }
}
["ruta", "producto", "stock"].forEach(id => campo(id).onchange = () => {
    if (id !== "stock") elegida = 0;
    estaciones();
});

// La solicitud no recibe documentos reales ni datos de pago.
const modal = document.querySelector("dialog");
let enviando = false;
let registrada = false;
const clave = "petro-borrador-01";
const controles = ["ficha", "orden", "tipo", "volumen", "plazo"];
function calculo() {
    const precio = campo("tipo").selectedIndex ? 15.4 : 14.6;
    const limite = campo("tipo").selectedIndex ? 1200 : 2000;
    const volumen = Number(campo("volumen").value);
    const flete = campo("plazo").selectedIndex ? 280 : 120;
    const valido = Number.isInteger(volumen) && volumen > 0 && volumen <= limite;
    return {precio, limite, volumen, flete, valido, total: precio * volumen + flete};
}
function cotizar() {
    const c = calculo();
    campo("volumen").max = c.limite;
    campo("limite").textContent = "Disponible para esta solicitud: " + c.limite + " galones. Pago contra entrega.";
    panel.innerHTML = "<h2>Costo estimado</h2>" + fila("Precio por galón", dinero(c.precio)) +
        fila("Combustible", c.valido ? dinero(c.precio * c.volumen) : "Revisa el volumen") +
        fila("Transporte", dinero(c.flete)) + fila("Total", c.valido ? "<strong>" + dinero(c.total) + "</strong>" : "Pendiente");
    const pendientes = [];
    if (!campo("ficha").checked) pendientes.push("ficha de la empresa");
    if (!campo("orden").checked) pendientes.push("orden de compra");
    if (registrada || enviando) {
        resultado(registrada ? "Solicitud PC-1049 registrada." : "Procesando la solicitud.");
        campo("restaurar").hidden = true;
        return;
    }
    const revision = ["Revisar documentos", pendientes.length ? "Falta revisar " + pendientes.length + (pendientes.length === 1 ? " documento" : " documentos") : "Documentos marcados",
        pendientes.length ? "Antes de enviar, comprueba que tienes " + pendientes.join(" y ") + "." : "Verifica los importes antes de confirmar. La lista no valida archivos.",
        () => {
            campo(!campo("ficha").checked ? "ficha" : !campo("orden").checked ? "orden" : "revisar").focus();
            return "Revisa los datos marcados. No se ha enviado la solicitud.";
        }];
    const entrega = ["Comparar plazos", "Elige el plazo de entrega", "La entrega estándar cuesta S/ 160 menos. La prioritaria llega 24 horas antes.",
        () => {
            campo("plazo").focus();
            return "Selecciona el plazo que prefieras. El total se actualizará.";
        }];
    recomendar(pendientes.length ? [revision, entrega] : [entrega, revision]);
}
controles.forEach(id => campo(id).oninput = () => {
    campo("aviso").textContent = "";
    cotizar();
});
function cargarBorrador() {
    try {
        const datos = JSON.parse(sessionStorage.getItem(clave));
        if (!datos) return;
        controles.forEach(id => {
            const entrada = campo(id);
            if (entrada.type === "checkbox") entrada.checked = datos[id];
            else entrada.value = datos[id];
        });
        campo("borrar").hidden = false;
        campo("aviso").textContent = "Borrador recuperado de esta pestaña.";
    } catch {
        campo("aviso").textContent = "El navegador no permite recuperar el borrador.";
    }
}
campo("guardar").onclick = () => {
    const datos = {};
    controles.forEach(id => {
        const entrada = campo(id);
        datos[id] = entrada.type === "checkbox" ? entrada.checked : entrada.value;
    });
    try {
        sessionStorage.setItem(clave, JSON.stringify(datos));
        campo("borrar").hidden = false;
        campo("aviso").textContent = "Borrador guardado en esta pestaña. Todavía no se ha enviado.";
    } catch {
        campo("aviso").textContent = "No se pudo guardar. Mantén la página abierta.";
    }
};
campo("borrar").onclick = () => {
    sessionStorage.removeItem(clave);
    campo("borrar").hidden = true;
    campo("aviso").textContent = "Borrador eliminado. Los campos siguen disponibles para editar.";
};
campo("revisar").onclick = () => {
    const c = calculo();
    for (const id of ["ficha", "orden", "volumen"]) {
        if (id === "volumen" ? !c.valido : !campo(id).checked) {
            campo("aviso").textContent = id === "volumen" ? "Indica un número entero de 1 a " + c.limite + " galones." :
                "Confirma que tienes la ficha de la empresa y la orden de compra.";
            campo(id).focus();
            return;
        }
    }
    campo("fase").textContent = "Paso 2 de 2";
    campo("resumen").textContent = campo("tipo").value + " · " + c.volumen + " galones · " + campo("plazo").value +
        " · Total " + dinero(c.total) + " con transporte incluido. Pago contra entrega.";
    modal.showModal();
};
campo("volver").onclick = () => modal.close();
modal.onclose = () => {
    if (!enviando) campo("fase").textContent = "Paso 1 de 2";
};
campo("confirmar").onclick = () => {
    if (enviando || registrada) return;
    enviando = true;
    modal.close();
    [...controles, "guardar", "borrar", "revisar", "confirmar"].forEach(id => campo(id).disabled = true);
    campo("aviso").textContent = campo("fase").textContent = "Registrando…";
    cotizar();
    setTimeout(() => {
        registrada = true;
        enviando = false;
        try { sessionStorage.removeItem(clave); } catch {}
        campo("borrar").hidden = true;
        campo("aviso").textContent = "Solicitud PC-1049 registrada. Consulta Mis pedidos.";
        campo("fase").textContent = "Registrada";
        registros.unshift(["PC-1049", "Solicitud recibida", campo("tipo").value + " · " + calculo().volumen + " gal", "Por confirmar", 2]);
        campo("filtro").selectedIndex = 0;
        if (vista !== "estaciones") actualizar();
    }, 1100);
};

// El código del pedido se conserva aunque se filtre la lista.
const registros = [
    ["PC-1048", "Demora de 2 horas", "Lurín · 800 gal", "Hoy, 16:00", 1],
    ["PC-1047", "En camino", "Chilca · 600 gal", "Hoy, 17:30", 2],
    ["PC-1046", "Entregado", "Pisco · 450 gal", "Ayer, 12:00", 3]
];
let codigo = "PC-1048";
let recordatorio = "";
function pedidos() {
    const filtro = campo("filtro").selectedIndex;
    const lista = campo("operaciones");
    lista.replaceChildren();
    const visibles = registros.filter(r => !filtro || r[4] === filtro);
    campo("pendientes").textContent = registros.filter(r => r[4] === 1).length + " por atender";
    const actual = visibles.find(r => r[0] === codigo) || visibles[0];
    if (!actual) {
        lista.textContent = "No hay operaciones en esta categoría.";
        panel.textContent = "Selecciona otro filtro.";
        resultado("No hay pedidos para revisar.");
        campo("restaurar").hidden = true;
        return;
    }
    codigo = actual[0];
    visibles.forEach(r => tarjeta(lista, r[0], r[3], r[2], r[1], r === actual, () => {
        codigo = r[0];
        pedidos();
    }));
    const demora = codigo === "PC-1048";
    panel.innerHTML = "<h2>Detalle de " + codigo + "</h2><span class='" + (actual[4] === 1 ? "alerta" : "estado") + "'>" +
        actual[1] + "</span>" + (demora ? fila("Hora original", "Hoy, 14:00") : "") +
        fila(actual[4] === 3 ? "Recepción" : "Entrega estimada", actual[3]) + fila("Último reporte", actual[4] === 3 ? "Ayer, 12:00" : codigo === "PC-1049" ? "Ahora" : "Hoy, 11:20");
    if (demora) {
        const accion = document.createElement("button");
        accion.textContent = actual[4] === 1 ? "Marcar como revisado" : "Volver a marcar pendiente";
        accion.onclick = () => {
            actual[4] = actual[4] === 1 ? 2 : 1;
            actual[1] = actual[4] === 1 ? "Demora de 2 horas" : "Demora revisada";
            campo("avisoPedido").textContent = "PC-1048 · " + actual[1] + ". La entrega sigue prevista para las 16:00.";
            pedidos();
        };
        panel.append(accion);
    }
    if (recordatorio) {
        const p = document.createElement("p");
        p.textContent = "Aviso simulado · " + recordatorio;
        const quitar = document.createElement("button");
        quitar.textContent = "Quitar aviso";
        quitar.onclick = () => {
            recordatorio = "";
            pedidos();
        };
        panel.append(p, quitar);
    }
    if (codigo === "PC-1046" || codigo === "PC-1049") {
        const recibido = codigo === "PC-1049";
        recomendar([
            ["Ver operaciones activas", "Consulta las operaciones en curso",
                recibido ? "Tu solicitud aún no tiene una hora de entrega confirmada. Puedes revisar los pedidos activos." :
                "La entrega ya terminó. Puedes consultar los pedidos que siguen en curso.",
                () => filtrar(2)],
            ["Ver pendientes", "Prioriza los cambios pendientes",
                "Revisa si alguna entrega requiere atención antes de organizar la recepción.", () => filtrar(1)]
        ]);
        return;
    }
    const objetivo = codigo;
    const hora = objetivo === "PC-1048" ? 16 : 17.5;
    recomendar([30, 60].map(min => {
        const tiempo = hora - min / 60;
        const texto = Math.floor(tiempo) + (tiempo % 1 ? ":30" : ":00");
        return [min + " minutos antes", "Revisa " + objetivo + " a las " + texto,
            (hora === 16 ? "La entrega pasó de las 14:00 a las 16:00." : "La entrega está prevista para las 17:30.") +
            " Deja " + min + " minutos para coordinar la recepción. El aviso se simula en pantalla.", () => {
                recordatorio = objetivo + " · " + texto;
                pedidos();
                return "Aviso registrado para " + recordatorio + ". El horario de entrega se mantiene.";
            }];
    }));
}
function filtrar(indice) {
    campo("filtro").selectedIndex = indice;
    pedidos();
    return "Filtro aplicado. No se modificaron los pedidos.";
}
campo("filtro").onchange = pedidos;

// Cada recomendación explica su motivo y espera una decisión.
function recomendar(lista) {
    opciones = lista;
    campo("alternativas").innerHTML = lista.map((item, i) => '<option value="' + i + '">' + item[0] + '</option>').join("");
    campo("acciones").hidden = false;
    campo("cambio").hidden = campo("restaurar").hidden = true;
    explicar();
}
function explicar() {
    sugerencia = opciones[campo("alternativas").selectedIndex];
    campo("recomendacion").textContent = sugerencia[1];
    campo("motivo").textContent = sugerencia[2];
}
function resultado(texto) {
    campo("recomendacion").textContent = "Tu decisión";
    campo("motivo").textContent = texto;
    campo("acciones").hidden = campo("cambio").hidden = true;
    campo("restaurar").hidden = false;
}
campo("modificar").onclick = () => {
    campo("cambio").hidden = false;
    campo("alternativas").focus();
};
campo("alternativas").onchange = explicar;
campo("aceptar").onclick = () => resultado(sugerencia[3]());
campo("rechazar").onclick = () => resultado("Sugerencia descartada. Conservas tu selección.");
campo("restaurar").onclick = actualizar;
campo("ampliar").onclick = () => campo("ampliar").setAttribute("aria-pressed", document.documentElement.classList.toggle("grande"));
window.addEventListener("hashchange", navegar);
cargarBorrador();
navegar();
