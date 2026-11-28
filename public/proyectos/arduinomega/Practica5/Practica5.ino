const int pinesLED[8] = {22, 23, 24, 25, 26, 27, 28, 29};
const int pinPot = A0; 

void setup() {
  for (int i = 0; i < 8; i++) {
    pinMode(pinesLED[i], OUTPUT);
  }
}

void loop() {
  
  int lecturaADC = analogRead(pinPot);
  
  
  int nivel = map(lecturaADC, 0, 1023, 0, 8);
  

  for (int i = 0; i < 8; i++) {
    if (i < nivel) {
      digitalWrite(pinesLED[i], HIGH);
    } else {
      digitalWrite(pinesLED[i], LOW);
    }
  }
  
  delay(20); 
}