from machine import Pin
import time

led = Pin(15, Pin.OUT)

while True:
    led.value(1)      # Enciende el LED
    time.sleep(0.5)   # Espera 0.5 segundos
    led.value(0)      # Apaga el LED
    time.sleep(0.5)   