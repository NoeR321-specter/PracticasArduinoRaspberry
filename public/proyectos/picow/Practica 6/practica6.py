from machine import Pin
import time

# Pines del teclado (vista frontal, de izquierda a derecha)
pines_filas = [0, 1, 2, 3]     # F1, F2, F3, F4
pines_columnas = [4, 5, 6, 7]  # C1, C2, C3, C4

filas = [Pin(p, Pin.OUT) for p in pines_filas]
columnas = [Pin(p, Pin.IN, Pin.PULL_DOWN) for p in pines_columnas]

# Salida para LED o etapa de potencia del motor
salida = Pin(15, Pin.OUT)
salida.value(0)

TECLAS = [
    ['1', '2', '3', 'A'],
    ['4', '5', '6', 'B'],
    ['7', '8', '9', 'C'],
    ['*', '0', '#', 'D'],
]

def leer_tecla():
    for i, fila in enumerate(filas):
        fila.value(1)
        time.sleep_us(50)  # Estabiliza la señal en cables largos
        for j, col in enumerate(columnas):
            if col.value() == 1:
                tecla = TECLAS[i][j]
                # Antirrebote: espera a que sueltes la tecla
                while col.value() == 1:
                    time.sleep_ms(20)
                fila.value(0)
                return tecla
        fila.value(0)
    return None

print("Sistema listo. Presiona 1 para ENCENDER o 0 para APAGAR.")

while True:
    tecla = leer_tecla()
    if tecla is not None:
        print("Tecla presionada:", tecla)
        if tecla == '1':
            salida.value(1)
            print("Estado: ENCENDIDO")
        elif tecla == '0':
            salida.value(0)
            print("Estado: APAGADO")
    time.sleep_ms(20)