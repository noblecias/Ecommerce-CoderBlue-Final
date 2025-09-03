(function () {
  const CLAVE_CARRITO = "TIENDA_CARRITO";
  const CLAVE_USUARIO = "TIENDA_USUARIO";
  let datosCarrito = cargarCarrito();

  function cargarCarrito() {
    try {
      const guardado = localStorage.getItem(CLAVE_CARRITO);
      const objeto = guardado ? JSON.parse(guardado) : { productos: [] };
      if (!objeto.productos || !Array.isArray(objeto.productos)) objeto.productos = [];
      return objeto;
    } catch { return { productos: [] }; }
  }

  function guardarCarrito() {
    localStorage.setItem(CLAVE_CARRITO, JSON.stringify(datosCarrito));
  }

  function convertirPrecio(texto) {
    if (!texto) return 0;
    const limpio = texto.replace(/[^\d.,]/g, "");
    let normal = limpio;
    const tieneDecimales = /\.\d{1,2}$/.test(normal);
    if (tieneDecimales) normal = normal.replace(/,/g, "");
    else {
      const comas = (normal.match(/,/g) || []).length;
      if (comas === 1 && /\,\d{1,2}$/.test(normal)) normal = normal.replace(",", ".");
      else normal = normal.replace(/,/g, "");
    }
    const numero = parseFloat(normal);
    return isNaN(numero) ? 0 : numero;
  }

  function mostrarPrecio(numero) {
    try {
      return numero.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 2 });
    } catch {
      return "$" + (Math.round(numero * 100) / 100).toFixed(2) + " MXN";
    }
  }

  function generarId(texto) {
    return String(texto || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  }

  function totalProductos() {
    return datosCarrito.productos.reduce((t, p) => t + p.cantidad, 0);
  }

  function actualizarContador() {
    const contador = document.querySelector(".CantidadCarrito");
    if (contador) contador.textContent = String(totalProductos());
  }

  async function asegurarUsuario() {
    let usuario = null;
    try { usuario = JSON.parse(localStorage.getItem(CLAVE_USUARIO) || "null"); } catch { usuario = null; }

    let intentos = 0;
    while (!usuario && intentos < 2) {
      const respuesta = await Swal.fire({
        title: "Bienvenido a BlueCoderShop",
        input: "text",
        inputLabel: "¿Cómo te llamas?",
        showCancelButton: true,
        confirmButtonText: "Guardar",
        cancelButtonText: "Cancelar"
      });
      if (respuesta.isConfirmed && respuesta.value && respuesta.value.trim()) {
        usuario = { nombre: respuesta.value.trim(), desde: Date.now() };
        localStorage.setItem(CLAVE_USUARIO, JSON.stringify(usuario));
        await Swal.fire("Hola", `Bienvenido ${usuario.nombre}`, "success");
      } else intentos++;
    }

    if (datosCarrito.productos.length > 12) {
      const vaciar = await Swal.fire({
        title: "Carrito grande",
        text: "¿Quieres vaciarlo?",
        showCancelButton: true,
        confirmButtonText: "Sí",
        cancelButtonText: "No"
      });
      if (vaciar.isConfirmed) {
        datosCarrito.productos = [];
        guardarCarrito();
      }
    }
  }

  function agregarProducto(producto, cantidad = 1) {
    const existente = datosCarrito.productos.find(p => p.id === producto.id);
    if (existente) existente.cantidad += cantidad;
    else datosCarrito.productos.push({ ...producto, cantidad });
    guardarCarrito();
    actualizarContador();
  }

  function eliminarProducto(id) {
    datosCarrito.productos = datosCarrito.productos.filter(p => p.id !== id);
    guardarCarrito();
    actualizarContador();
  }

  function vaciarCarrito() {
    datosCarrito.productos = [];
    guardarCarrito();
    actualizarContador();
    localStorage.removeItem(CLAVE_USUARIO);
  }

  function calcularTotal() {
    return datosCarrito.productos.reduce((t, p) => t + p.precio * p.cantidad, 0);
  }

  async function iniciarPaginaProductos() {
    const listaProductos = document.querySelectorAll(".ContenedorProductos .Producto");
    if (!listaProductos.length) return;
    await asegurarUsuario();
    actualizarContador();

    listaProductos.forEach((productoElemento, indice) => {
      const titulo = productoElemento.querySelector(".ProductoTitulo")?.textContent?.trim() || `producto-${indice+1}`;
      const precioTexto = productoElemento.querySelector(".ProductoPrecio")?.textContent || "";
      const precio = convertirPrecio(precioTexto);
      const imagen = productoElemento.querySelector(".ProductoImagen")?.getAttribute("src") || "";
      const id = generarId(titulo) || `id-${indice+1}`;
      const boton = productoElemento.querySelector(".AgregarCarrito");

      if (boton) {
        boton.addEventListener("click", async () => {
          const confirmar = await Swal.fire({
            title: `¿Agregar 1 "${titulo}"?`,
            text: `Precio: ${mostrarPrecio(precio)}`,
            showCancelButton: true,
            confirmButtonText: "Sí",
            cancelButtonText: "Otra cantidad"
          });

          if (confirmar.isConfirmed) {
            agregarProducto({ id, titulo, precio, img: imagen }, 1);
            await Swal.fire("Agregado", `"${titulo}" se agregó.`, "success");
          } else if (confirmar.dismiss === Swal.DismissReason.cancel) {
            const cantidadRespuesta = await Swal.fire({
              title: "Cantidad",
              input: "number",
              inputValue: 1,
              confirmButtonText: "Agregar",
              showCancelButton: true
            });
            const cantidad = parseInt(cantidadRespuesta.value, 10);
            if (cantidadRespuesta.isConfirmed && cantidad > 0) {
              agregarProducto({ id, titulo, precio, img: imagen }, cantidad);
              await Swal.fire("Agregado", `${cantidad} de "${titulo}" agregados.`, "success");
            }
          }
        });
      }
    });
  }

  async function mostrarCarrito() {
    const contenedor = document.querySelector(".CarritoProductos");
    const vacio = document.querySelector(".CarritoVacio");
    const totalElemento = document.getElementById("Total");
    const botonVaciar = document.querySelector(".CarritoFuncionesVaciar");
    const botonComprar = document.querySelector(".CarritoFuncionesComprar");
    if (!contenedor || !totalElemento) return;

    if (datosCarrito.productos.length === 0) {
      if (vacio) vacio.style.display = "block";
      contenedor.innerHTML = "";
      totalElemento.textContent = mostrarPrecio(0);
    } else {
      if (vacio) vacio.style.display = "none";
      let html = "";
      datosCarrito.productos.forEach(p => {
        const subtotal = p.precio * p.cantidad;
        html += `
          <div class="CarritoProducto">
            <img src="${p.img || "./Imagenes/placeholder.png"}" alt="">
            <div class="CarritoProductoNombre">
              <small>Nombre</small>
              <h3>${p.titulo}</h3>
            </div>
            <div class="CarritoProductoCantidad">
              <small>Cantidad</small>
              <button class="btnMenos" data-id="${p.id}">-</button>
              <p>${p.cantidad}</p>
              <button class="btnMas" data-id="${p.id}">+</button>
            </div>
            <div class="CarritoProductoPrecio">
              <small>Precio:</small>
              <p>${mostrarPrecio(p.precio)}</p>
            </div>
            <div class="CarritoProductoSubtotal">
              <small>Subtotal:</small>
              <p>${mostrarPrecio(subtotal)}</p>
            </div>
            <button class="CarritoProductoEliminar" data-id="${p.id}">
              <i class="bi bi-trash3-fill"></i>
            </button>
          </div>
        `;
      });
      contenedor.innerHTML = html;
      totalElemento.textContent = mostrarPrecio(calcularTotal());
    }

    actualizarContador();

    contenedor.onclick = async (e) => {
      if (e.target.closest(".CarritoProductoEliminar")) {
        const id = e.target.closest(".CarritoProductoEliminar").dataset.id;
        eliminarProducto(id);
        await mostrarCarrito();
      }
      if (e.target.closest(".btnMas")) {
        const id = e.target.closest(".btnMas").dataset.id;
        const producto = datosCarrito.productos.find(x => x.id === id);
        if (producto) { producto.cantidad++; guardarCarrito(); await mostrarCarrito(); }
      }
      if (e.target.closest(".btnMenos")) {
        const id = e.target.closest(".btnMenos").dataset.id;
        const producto = datosCarrito.productos.find(x => x.id === id);
        if (producto && producto.cantidad > 1) { producto.cantidad--; guardarCarrito(); await mostrarCarrito(); }
      }
    };

    if (botonVaciar) {
      botonVaciar.onclick = async () => {
        const confirmar = await Swal.fire({
          title: "¿Vaciar carrito?",
          showCancelButton: true,
          confirmButtonText: "Sí",
          cancelButtonText: "No"
        });
        if (confirmar.isConfirmed) { vaciarCarrito(); await mostrarCarrito(); }
      };
    }

    if (botonComprar) {
      botonComprar.onclick = async () => {
        if (datosCarrito.productos.length === 0) {
          await Swal.fire("Carrito vacío", "Agrega productos.", "info");
          return;
        }
        let usuario = null;
        try { usuario = JSON.parse(localStorage.getItem(CLAVE_USUARIO) || "null"); } catch { usuario = null; }
        let nombre = usuario?.nombre;

        if (!nombre) {
          const respuesta = await Swal.fire({
            title: "Nombre para la compra",
            input: "text",
            confirmButtonText: "Aceptar",
            showCancelButton: true
          });
          if (!respuesta.isConfirmed || !respuesta.value.trim()) return;
          nombre = respuesta.value.trim();
        }

        await Swal.fire("Compra realizada", `Gracias ${nombre}. Total: ${mostrarPrecio(calcularTotal())}`, "success");
        vaciarCarrito();
        await mostrarCarrito();
      };
    }
  }

  document.addEventListener("DOMContentLoaded", async () => {
    await iniciarPaginaProductos();
    await mostrarCarrito();
  });
})();
