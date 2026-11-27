from machine import Pin
import time

leds = [Pin(i, Pin.OUT) for i in range(8)]

while True:
    for contador in range(256):  # Cuenta de 0 a 255
        for bit in range(8):
            leds[bit].value((contador >> bit) & 1)
        time.sleep(0.25)