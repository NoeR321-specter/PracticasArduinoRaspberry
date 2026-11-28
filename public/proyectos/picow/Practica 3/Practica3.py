from machine import Pin
import time

leds = [Pin(i, Pin.OUT) for i in range(8)]

def mostrar_byte(valor):
    for i in range(8):
        leds[i].value((valor >> i) & 1)

patron = 0b00000001
direccion = 1  # 1 = izquierda (<<), -1 = derecha (>>)

while True:
    mostrar_byte(patron)
    time.sleep(0.12)

    if direccion == 1:
        patron <<= 1
        if patron == 0b10000000:
            direccion = -1
    else:
        patron >>= 1
        if patron == 0b00000001:
            direccion = 1