#include <Wire.h>
#include <LiquidCrystal_I2C.h>

// Dirección I2C común: 0x27 (si no muestra texto, prueba con 0x3F)
LiquidCrystal_I2C lcd(0x27, 16, 2);

float tempCentigrados;
float tempFahrenheit; // Declarada en el código original (sin uso actual)
int lectura;
int pin_sensor = A0;

void setup() {
  pinMode(pin_sensor, INPUT);
  
  lcd.init();        // Inicializa la pantalla I2C
  lcd.backlight();   // Enciende la luz de fondo
  
  lcd.print("Sensor de");
  lcd.setCursor(0, 1);
  lcd.print("Temperatura LM35");
  delay(2500);
  lcd.clear();
}

void loop() {
  lectura = analogRead(pin_sensor);
  tempCentigrados = (5.0 * lectura * 100.0) / 1024.0;
  
  lcd.setCursor(2, 0);
  lcd.print("Temperatura");
  lcd.setCursor(0, 1);
  lcd.print(tempCentigrados);
  lcd.print(" C   "); // Espacios extra para borrar dígitos residuales
  delay(500);
}