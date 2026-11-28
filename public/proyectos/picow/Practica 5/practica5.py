from machine import Pin
import time

# --- CONFIGURACIÓN DEL DISPLAY ---
ANODO_COMUN = True      # True = Ánodo común | False = Cátodo común
USA_TRANSISTOR = False  # False = D1/D2 directo a GP8/GP9 | True = Con transistores

# Pines de segmentos: [a, b, c, d, e, f, g]
segmentos = [Pin(i, Pin.OUT) for i in range(7)]

# Pines de selección de dígito
digito_decenas = Pin(8, Pin.OUT)
digito_unidades = Pin(9, Pin.OUT)

# Tabla de verdad (1 = segmento encendido, 0 = apagado)
# Orden: [a, b, c, d, e, f, g]
TABLA = [
    [1, 1, 1, 1, 1, 1, 0],  # 0
    [0, 1, 1, 0, 0, 0, 0],  # 1
    [1, 1, 0, 1, 1, 0, 1],  # 2
    [1, 1, 1, 1, 0, 0, 1],  # 3
    [0, 1, 1, 0, 0, 1, 1],  # 4
    [1, 0, 1, 1, 0, 1, 1],  # 5
    [1, 0, 1, 1, 1, 1, 1],  # 6
    [1, 1, 1, 0, 0, 0, 0],  # 7
    [1, 1, 1, 1, 1, 1, 1],  # 8
    [1, 1, 1, 1, 0, 1, 1],  # 9
]

# Niveles lógicos según tipo de display y uso de transistores
DIGITO_ON = 1 if (ANODO_COMUN != USA_TRANSISTOR) else 0
DIGITO_OFF = 1 - DIGITO_ON

def escribir_segmentos(numero):
    patron = TABLA[numero]
    for i in range(7):
        estado = (1 - patron[i]) if ANODO_COMUN else patron[i]
        segmentos[i].value(estado)

def refrescar_display(valor):
    decenas = valor // 10
    unidades = valor % 10

    # Mostrar decenas (apaga ambos primero para evitar efecto fantasma)
    digito_decenas.value(DIGITO_OFF)
    digito_unidades.value(DIGITO_OFF)
    escribir_segmentos(decenas)
    digito_decenas.value(DIGITO_ON)
    time.sleep_ms(5)

    # Mostrar unidades
    digito_decenas.value(DIGITO_OFF)
    digito_unidades.value(DIGITO_OFF)
    escribir_segmentos(unidades)
    digito_unidades.value(DIGITO_ON)
    time.sleep_ms(5)

contador = 1
ultimo_cambio = time.ticks_ms()
INTERVALO_MS = 500  # Velocidad del conteo (500 ms = medio segundo)

while True:
    refrescar_display(contador)

    # Incrementa el contador sin detener el multiplexado
    ahora = time.ticks_ms()
    if time.ticks_diff(ahora, ultimo_cambio) >= INTERVALO_MS:
        ultimo_cambio = ahora
        contador += 1
        if contador > 99:
            contador = 1