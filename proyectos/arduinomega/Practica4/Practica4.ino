const int pinesLED[8] = {22, 23, 24, 25, 26, 27, 28, 29};
byte contador = 0;

void setup() {
  for (int i = 0; i < 8; i++) {
    pinMode(pinesLED[i], OUTPUT);
  }
}

void loop() {
  // Lee los 8 bits del número actual y los envía a cada pin
  for (int i = 0; i < 8; i++) {
    digitalWrite(pinesLED[i], bitRead(contador, i));
  }
  
  contador++; // Suma 1 al contador (de 0 a 255)
  delay(200); // Velocidad del conteo
}