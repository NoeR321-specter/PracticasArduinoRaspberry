from machine import Pin
import time

led = Pin(15, Pin.OUT)
boton = Pin(14, Pin.IN, Pin.PULL_UP)

# Modo directo: el LED enciende mientras mantienes presionado el botón
while True:
    if boton.value() == 0:  # Presionado (conectado a GND)
        led.value(1)
    else:
        led.value(0)
    time.sleep_ms(20)       # Pequeña pausa antirrebote