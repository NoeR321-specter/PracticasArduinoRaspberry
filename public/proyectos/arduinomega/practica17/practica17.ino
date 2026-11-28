#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <OneWire.h>
#include <DallasTemperature.h>

// Dirección I2C común: 0x27 (si no muestra texto, prueba con 0x3F)
LiquidCrystal_I2C lcd(0x27, 16, 2);

const int pinDatosDQ = 9;
OneWire oneWireObjeto(pinDatosDQ);
DallasTemperature sensorDS18B20(&oneWireObjeto);

void setup() {
  lcd.init();        // Inicializa la pantalla I2C
  lcd.backlight();   // Enciende la luz de fondo
  lcd.home();
  
  sensorDS18B20.begin();
  
  lcd.print("Sensor de");
  lcd.setCursor(0, 1);
  lcd.print("Temperatura DS18");
  delay(2500);
  lcd.clear();
}

void loop() {
  sensorDS18B20.requestTemperatures();
  
  lcd.setCursor(2, 0);
  lcd.print("Temperatura");
  lcd.setCursor(2, 1);
  lcd.print(sensorDS18B20.getTempCByIndex(0));
  lcd.print(" C   "); // Espacios extra para evitar dígitos residuales
  delay(1000);
}