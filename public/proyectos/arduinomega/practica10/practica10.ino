#include <Keypad.h>

const int LED = 13;

const byte rowsCount = 4;
const byte columnsCount = 4;

char keys[rowsCount][columnsCount] = {
  {'1', '2', '3', 'A'},
  {'4', '5', '6', 'B'},
  {'7', '8', '9', 'C'},
  {'*', '0', '#', 'D'}
};

// Conectando el teclado en orden de izquierda a derecha (F1..F4 y C1..C4)
const byte rowPins[rowsCount] = {22, 23, 24, 25};     // F1, F2, F3, F4
const byte columnsPins[columnsCount] = {26, 27, 28, 29}; // C1, C2, C3, C4

Keypad keypad = Keypad(makeKeymap(keys), rowPins, columnsPins, rowsCount, columnsCount);

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  char key = keypad.getKey();
  
  if (key == '1') {
    digitalWrite(LED, HIGH); // Enciende el LED al presionar '1'
  } 
  else if (key == '0') {
    digitalWrite(LED, LOW);  // Apaga el LED al presionar '0'
  }
}