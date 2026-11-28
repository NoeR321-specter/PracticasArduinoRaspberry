void setup() {
  // Configura los 8 pines del Puerto A (Pines 22 al 29 en Arduino Mega) como SALIDAS
  DDRA = 0b11111111; // Equivalente a 0xFF o 255
}

void loop() {
  // Corrimiento de derecha a izquierda (Pin 22 hacia Pin 29)
  for (int i = 0; i < 8; i++) {
    PORTA = (1 << i); // Desplaza el bit '1' un total de 'i' posiciones a la izquierda
    delay(150);
  }
  
  // Corrimiento de regreso: de izquierda a derecha (Pin 28 hacia Pin 23)
  for (int i = 6; i > 0; i--) {
    PORTA = (1 << i); 
    delay(150);
  }
}