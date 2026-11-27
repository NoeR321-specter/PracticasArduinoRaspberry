import bluetooth
import struct
import time
from machine import Pin, PWM
from micropython import const

# --- CONSTANTES BLE (Nordic UART Service) ---
_IRQ_CENTRAL_CONNECT = const(1)
_IRQ_CENTRAL_DISCONNECT = const(2)
_IRQ_GATTS_WRITE = const(3)

_FLAG_READ = const(0x0002)
_FLAG_WRITE_NO_RESPONSE = const(0x0004)
_FLAG_WRITE = const(0x0008)
_FLAG_NOTIFY = const(0x0010)

_UART_UUID = bluetooth.UUID("6E400001-B5A3-F393-E0A9-E50E24DCCA9E")
_UART_TX = (
    bluetooth.UUID("6E400003-B5A3-F393-E0A9-E50E24DCCA9E"),
    _FLAG_READ | _FLAG_NOTIFY,
)
_UART_RX = (
    bluetooth.UUID("6E400002-B5A3-F393-E0A9-E50E24DCCA9E"),
    _FLAG_WRITE | _FLAG_WRITE_NO_RESPONSE,
)
_UART_SERVICE = (_UART_UUID, (_UART_TX, _UART_RX))


def crear_payload_ble(nombre, servicios=None):
    payload = bytearray()

    def agregar(tipo, valor):
        nonlocal payload
        payload += struct.pack("BB", len(valor) + 1, tipo) + valor

    agregar(0x01, struct.pack("B", 0x06))  # Modo BLE detectable
    if nombre:
        agregar(0x09, nombre.encode())
    if servicios:
        for uuid in servicios:
            b = bytes(uuid)
            if len(b) == 2:
                agregar(0x03, b)
            elif len(b) == 4:
                agregar(0x05, b)
            elif len(b) == 16:
                agregar(0x07, b)
    return payload


class BLEUart:
    def __init__(self, nombre="PicoDC", on_disconnect=None):
        self._ble = bluetooth.BLE()
        self._ble.active(True)
        self._ble.irq(self._irq)
        ((self._tx_handle, self._rx_handle),) = self._ble.gatts_register_services(
            (_UART_SERVICE,)
        )
        self._conexiones = set()
        self._buffer = bytearray()
        self._on_disconnect = on_disconnect
        # Máximo 8 caracteres en el nombre para no superar los 31 bytes del paquete BLE
        self._payload = crear_payload_ble(nombre, servicios=[_UART_UUID])
        self._anunciar()

    def _irq(self, event, data):
        if event == _IRQ_CENTRAL_CONNECT:
            conn_handle, _, _ = data
            self._conexiones.add(conn_handle)
            led_estado.value(1)
            print("Dispositivo Bluetooth conectado")

        elif event == _IRQ_CENTRAL_DISCONNECT:
            conn_handle, _, _ = data
            self._conexiones.discard(conn_handle)
            led_estado.value(0)
            print("Dispositivo desconectado")
            if self._on_disconnect:
                self._on_disconnect()
            self._anunciar()

        elif event == _IRQ_GATTS_WRITE:
            conn_handle, value_handle = data
            if conn_handle in self._conexiones and value_handle == self._rx_handle:
                self._buffer.extend(self._ble.gatts_read(self._rx_handle))

    def _anunciar(self, intervalo_us=100_000):
        self._ble.gap_advertise(intervalo_us, adv_data=self._payload)

    def hay_datos(self):
        return len(self._buffer) > 0

    def leer_comando(self):
        texto = bytes(self._buffer).decode("utf-8", "ignore").strip().upper()
        self._buffer = bytearray()
        return texto

    def enviar(self, mensaje):
        datos = (mensaje + "\r\n").encode()
        for conn in self._conexiones:
            self._ble.gatts_notify(conn, self._tx_handle, datos)


# --- CONFIGURACIÓN DEL MOTOR L298N ---
led_estado = Pin("LED", Pin.OUT)
led_estado.value(0)

in1 = Pin(14, Pin.OUT)
in2 = Pin(15, Pin.OUT)
ena = PWM(Pin(13))
ena.freq(1000)

velocidad = 100  # Porcentaje inicial (0 a 100)
estado_motor = "STOP"


def aplicar_pwm(porcentaje):
    duty = int(porcentaje * 65535 / 100)
    ena.duty_u16(duty)


def detener():
    global estado_motor
    in1.value(0)
    in2.value(0)
    ena.duty_u16(0)
    estado_motor = "STOP"


def adelante():
    global estado_motor
    in1.value(1)
    in2.value(0)
    aplicar_pwm(velocidad)
    estado_motor = "ADELANTE"


def reversa():
    global estado_motor
    in1.value(0)
    in2.value(1)
    aplicar_pwm(velocidad)
    estado_motor = "REVERSA"


# Inicializar detenido y arrancar BLE (detiene el motor automáticamente si se pierde la conexión)
detener()
ble = BLEUart(nombre="PicoDC", on_disconnect=detener)
print("Esperando conexión BLE con nombre: PicoDC")

while True:
    if ble.hay_datos():
        cmd = ble.leer_comando()
        print("Comando recibido:", cmd)

        if cmd in ("1", "F"):
            adelante()
            ble.enviar(f"Motor: ADELANTE ({velocidad}%)")

        elif cmd in ("2", "R"):
            reversa()
            ble.enviar(f"Motor: REVERSA ({velocidad}%)")

        elif cmd in ("0", "S"):
            detener()
            ble.enviar("Motor: DETENIDO")

        elif cmd.startswith("V") and cmd[1:].isdigit():
            velocidad = max(0, min(100, int(cmd[1:])))
            if estado_motor != "STOP":
                aplicar_pwm(velocidad)
            ble.enviar(f"Velocidad ajustada a {velocidad}%")

        else:
            ble.enviar("Comandos: 1=Adelante, 2=Reversa, 0=Parar, V0-V100=Velocidad")

    time.sleep_ms(20)